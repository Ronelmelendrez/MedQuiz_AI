begin;

create or replace function public.set_material_review_status(
  p_material_id uuid,
  p_review_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  requesting_user uuid := auth.uid();
begin
  if requesting_user is null then
    raise exception 'Authentication is required.';
  end if;

  if p_review_status not in ('pending', 'needs_correction') then
    raise exception 'Only pending or needs-correction review states can be set directly.';
  end if;

  perform 1
  from public.materials
  where id = p_material_id
    and user_id = requesting_user
  for update;

  if not found then
    raise exception 'Material not found.';
  end if;

  update public.materials
  set
    review_status = p_review_status,
    reviewed_at = case
      when p_review_status = 'needs_correction' then now()
      else null
    end,
    reviewed_by = case
      when p_review_status = 'needs_correction' then requesting_user
      else null
    end,
    updated_at = now()
  where id = p_material_id
    and user_id = requesting_user;
end;
$function$;

alter function public.set_material_review_status(uuid, text)
  owner to postgres;
revoke all on function public.set_material_review_status(uuid, text)
  from public, anon;
grant execute on function public.set_material_review_status(uuid, text)
  to authenticated;

create or replace function public.invalidate_material_approval_on_page_review_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.corrected_text is distinct from old.corrected_text
    or new.review_status is distinct from old.review_status
  then
    perform 1
    from public.materials
    where id = old.material_id
    for update;

    if not found then
      raise exception 'Material not found for the reviewed page.';
    end if;

    update public.materials
    set
      review_status = 'pending',
      reviewed_at = null,
      reviewed_by = null,
      updated_at = now()
    where id = old.material_id
      and review_status = 'approved';
  end if;

  return new;
end;
$function$;

alter function public.invalidate_material_approval_on_page_review_change()
  owner to postgres;
revoke all on function public.invalidate_material_approval_on_page_review_change()
  from public, anon, authenticated;

create trigger material_pages_invalidate_material_approval
before update of corrected_text, review_status
on public.material_pages
for each row
execute function public.invalidate_material_approval_on_page_review_change();

create or replace function public.insert_generation_questions_if_sources_approved(
  p_job_id uuid,
  p_expected_chunk_sets jsonb,
  p_questions jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  requesting_user uuid := auth.uid();
  selected_job_status text;
  selected_source_mode text;
  expected_source_count integer;
  unique_expected_source_count integer;
  expected_chunk_set_count integer;
  expected_source record;
  selected_material_status text;
  selected_review_status text;
  selected_active_chunk_set_id uuid;
  selected_chunk_set_status text;
  source_chunk record;
  selected_source_chunk_id uuid;
  question_count integer;
  inserted_questions jsonb;
begin
  if requesting_user is null then
    return jsonb_build_object(
      'ok', false,
      'code', 'UNAUTHENTICATED',
      'message', 'Please sign in again.'
    );
  end if;

  if jsonb_typeof(p_expected_chunk_sets) is distinct from 'array'
    or jsonb_typeof(p_questions) is distinct from 'array'
  then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'Invalid generation result.'
    );
  end if;

  expected_source_count := jsonb_array_length(p_expected_chunk_sets);
  question_count := jsonb_array_length(p_questions);
  if expected_source_count < 1
    or expected_source_count > 100
    or question_count < 1
    or question_count > 100
  then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'Invalid generation result.'
    );
  end if;

  select
    count(distinct source.material_id),
    count(source.chunk_set_id)
  into unique_expected_source_count, expected_chunk_set_count
  from jsonb_to_recordset(p_expected_chunk_sets)
    as source(material_id uuid, chunk_set_id uuid);

  if unique_expected_source_count <> expected_source_count
    or expected_chunk_set_count <> expected_source_count
  then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'Invalid source snapshot.'
    );
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_questions) as question(value)
    where jsonb_typeof(question.value) is distinct from 'object'
  ) or exists (
    select 1
    from jsonb_array_elements(p_questions) as question(value)
    where jsonb_typeof(question.value -> 'source_chunk_ids')
      is distinct from 'array'
  ) or exists (
    select 1
    from jsonb_array_elements(p_questions) as question(value)
    where jsonb_array_length(question.value -> 'source_chunk_ids') = 0
  ) or exists (
    select 1
    from jsonb_array_elements(p_questions) as question(value)
    cross join lateral jsonb_array_elements_text(
      question.value -> 'source_chunk_ids'
    ) as source(chunk_id)
    where source.chunk_id !~
      '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
  )
  then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'Generated questions have invalid source references.'
    );
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_questions) as question(value)
    where coalesce(question.value ->> 'type', '') not in (
        'anatomy',
        'mechanism',
        'disease',
        'pharmacology',
        'clinical-vignette'
      )
      or coalesce(
        length(btrim(question.value ->> 'stem')),
        0
      ) not between 20 and 5000
      or coalesce(
        length(btrim(question.value ->> 'explanation')),
        0
      ) not between 20 and 5000
      or coalesce(question.value ->> 'correct', '') not in (
        'A', 'B', 'C', 'D', 'E'
      )
      or jsonb_typeof(question.value -> 'choices')
        is distinct from 'array'
      or jsonb_typeof(question.value -> 'distractor_notes')
        is distinct from 'object'
      or (
        question.value ? 'subject'
        and jsonb_typeof(question.value -> 'subject')
          not in ('string', 'null')
      )
      or (
        question.value ? 'topic'
        and jsonb_typeof(question.value -> 'topic')
          not in ('string', 'null')
      )
  )
  then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'Generated questions failed schema validation.'
    );
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_questions) as question(value)
    where jsonb_array_length(question.value -> 'choices') not between 4 and 5
  ) or exists (
    select 1
    from jsonb_array_elements(p_questions) as question(value)
    cross join lateral jsonb_array_elements(
      question.value -> 'choices'
    ) as choice(value)
    where coalesce(choice.value ->> 'id', '') not in (
        'A', 'B', 'C', 'D', 'E'
      )
      or coalesce(
        length(btrim(choice.value ->> 'text')),
        0
      ) not between 1 and 1000
  ) or exists (
    select 1
    from jsonb_array_elements(p_questions) as question(value)
    where (
      select count(distinct choice.value ->> 'id')
      from jsonb_array_elements(
        question.value -> 'choices'
      ) as choice(value)
    ) <> jsonb_array_length(question.value -> 'choices')
      or not exists (
        select 1
        from jsonb_array_elements(
          question.value -> 'choices'
        ) as choice(value)
        where choice.value ->> 'id' = question.value ->> 'correct'
      )
  )
  then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'Generated question choices are invalid.'
    );
  end if;

  select job.status, config.source_mode
  into selected_job_status, selected_source_mode
  from public.generation_jobs as job
  join public.quiz_configs as config
    on config.id = job.config_id
   and config.user_id = job.user_id
  where job.id = p_job_id
    and job.user_id = requesting_user
  for update of job, config;

  if not found then
    return jsonb_build_object(
      'ok', false,
      'code', 'NOT_FOUND',
      'message', 'Generation job not found.'
    );
  end if;

  if selected_job_status <> 'running' then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'Generation job is no longer active.'
    );
  end if;

  for expected_source in
    select source.material_id, source.chunk_set_id
    from jsonb_to_recordset(p_expected_chunk_sets)
      as source(material_id uuid, chunk_set_id uuid)
    order by source.material_id
  loop
    select material.status, material.review_status, material.active_chunk_set_id
    into
      selected_material_status,
      selected_review_status,
      selected_active_chunk_set_id
    from public.materials as material
    where material.id = expected_source.material_id
      and material.user_id = requesting_user
    for update;

    if not found then
      return jsonb_build_object(
        'ok', false,
        'code', 'FORBIDDEN',
        'message', 'One or more selected materials are not available.'
      );
    end if;

    if selected_material_status <> 'ready'
      or selected_review_status <> 'approved'
      or selected_active_chunk_set_id <> expected_source.chunk_set_id
    then
      return jsonb_build_object(
        'ok', false,
        'code', 'VALIDATION',
        'message', 'A selected material changed during generation. Please try again.'
      );
    end if;

    select chunk_set.status
    into selected_chunk_set_status
    from public.material_chunk_sets as chunk_set
    where chunk_set.id = expected_source.chunk_set_id
      and chunk_set.material_id = expected_source.material_id
    for update;

    if not found or selected_chunk_set_status <> 'active' then
      return jsonb_build_object(
        'ok', false,
        'code', 'VALIDATION',
        'message', 'A selected source index changed during generation. Please try again.'
      );
    end if;
  end loop;

  for source_chunk in
    select distinct source.chunk_id::uuid as id
    from jsonb_array_elements(p_questions) as question(value)
    cross join lateral jsonb_array_elements_text(
      question.value -> 'source_chunk_ids'
    ) as source(chunk_id)
    order by id
  loop
    selected_source_chunk_id := null;
    select chunk.id
    into selected_source_chunk_id
    from public.material_chunks as chunk
    join jsonb_to_recordset(p_expected_chunk_sets)
      as expected(material_id uuid, chunk_set_id uuid)
      on expected.material_id = chunk.material_id
     and expected.chunk_set_id = chunk.chunk_set_id
    where chunk.id = source_chunk.id
    for update of chunk;

    if not found then
      return jsonb_build_object(
        'ok', false,
        'code', 'VALIDATION',
        'message', 'Generated questions cite a source outside the approved snapshot.'
      );
    end if;
  end loop;

  with question_input as (
    select item.value
    from jsonb_array_elements(p_questions) with ordinality as item(value, position)
    order by item.position
  ),
  inserted as (
    insert into public.questions (
      job_id,
      type,
      stem,
      choices,
      correct,
      explanation,
      distractor_notes,
      subject,
      topic,
      source_chunk_ids,
      source_document,
      source_page,
      source_mode,
      validation_status
    )
    select
      p_job_id,
      question.type,
      question.stem,
      question.choices,
      question.correct,
      question.explanation,
      coalesce(question.distractor_notes, '{}'::jsonb),
      question.subject,
      question.topic,
      question.source_chunk_ids,
      citation.file_name,
      citation.page,
      selected_source_mode,
      'auto-validated'
    from question_input as input
    cross join lateral jsonb_to_record(input.value) as question(
      type text,
      stem text,
      choices jsonb,
      correct text,
      explanation text,
      distractor_notes jsonb,
      subject text,
      topic text,
      source_chunk_ids jsonb
    )
    cross join lateral (
      select material.file_name, chunk.page
      from jsonb_array_elements_text(question.source_chunk_ids)
        with ordinality as source(chunk_id, position)
      join public.material_chunks as chunk
        on chunk.id = source.chunk_id::uuid
      join public.materials as material
        on material.id = chunk.material_id
      order by source.position
      limit 1
    ) as citation
    returning
      id,
      job_id,
      type,
      stem,
      choices,
      correct,
      explanation,
      distractor_notes,
      subject,
      topic,
      source_chunk_ids,
      source_document,
      source_page,
      source_mode,
      validation_status
  )
  select coalesce(
    jsonb_agg(jsonb_build_object(
      'id', inserted.id,
      'job_id', inserted.job_id,
      'type', inserted.type,
      'stem', inserted.stem,
      'choices', inserted.choices,
      'correct', inserted.correct,
      'explanation', inserted.explanation,
      'distractor_notes', inserted.distractor_notes,
      'subject', inserted.subject,
      'topic', inserted.topic,
      'source_chunk_ids', inserted.source_chunk_ids,
      'source_document', inserted.source_document,
      'source_page', inserted.source_page,
      'source_mode', inserted.source_mode,
      'validation_status', inserted.validation_status
    )),
    '[]'::jsonb
  )
  into inserted_questions
  from inserted;

  return jsonb_build_object(
    'ok', true,
    'questions', inserted_questions
  );
exception
  when data_exception or integrity_constraint_violation then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'Generated questions failed database validation.'
    );
end;
$function$;

alter function public.insert_generation_questions_if_sources_approved(
  uuid,
  jsonb,
  jsonb
) owner to postgres;
revoke all on function public.insert_generation_questions_if_sources_approved(
  uuid,
  jsonb,
  jsonb
) from public, anon;
grant execute on function public.insert_generation_questions_if_sources_approved(
  uuid,
  jsonb,
  jsonb
) to authenticated;

revoke insert on public.questions from authenticated;

commit;
