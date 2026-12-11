begin;
~
drop view if exists public.subject_summary cascade;
drop view if exists public.topic_summary cascade;
drop view if exists public.subject_review_questions cascade;
drop view if exists public.subject_quizzes cascade;

alter table public.quiz_configs
  drop constraint if exists quiz_configs_format_check;

alter table public.quiz_configs
  add constraint quiz_configs_format_check
  check (format in (
    'single-best-answer',
    'multiple-answer',
    'situational',
    'mixed'
  ));

do $type$
begin
  if (
    select udt_name
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'questions'
      and column_name = 'correct'
  ) = 'text' then
    alter table public.questions
      alter column correct type text[]
      using array[correct];
  end if;
end;
$type$;

alter table public.questions
  drop constraint if exists questions_type_check;

alter table public.questions
  add constraint questions_type_check
  check (type in (
    'single-best-answer',
    'multiple-answer',
    'clinical-vignette',
    'anatomy',
    'mechanism',
    'disease',
    'pharmacology'
  ));

alter table public.questions
  add column if not exists answer_mode text not null default 'single';

alter table public.questions
  drop constraint if exists questions_answer_mode_check,
  drop constraint if exists questions_correct_cardinality_check,
  drop constraint if exists questions_correct_mode_check;

alter table public.questions
  add constraint questions_answer_mode_check
    check (answer_mode in ('single', 'multiple')),
  add constraint questions_correct_cardinality_check
    check (cardinality(correct) between 1 and 5),
  add constraint questions_correct_mode_check
    check (
      (answer_mode = 'single' and cardinality(correct) = 1)
      or (answer_mode = 'multiple' and cardinality(correct) >= 2)
    );

do $type$
begin
  if (
    select udt_name
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'answers'
      and column_name = 'selected'
  ) = 'text' then
    alter table public.answers
      alter column selected type text[]
      using case
        when selected is null then null
        else array[selected]
      end;
  end if;
end;
$type$;

alter table public.answers
  drop constraint if exists answers_selected_cardinality_check;

alter table public.answers
  add constraint answers_selected_cardinality_check
    check (selected is null or cardinality(selected) between 1 and 5);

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
      or jsonb_typeof(question.value -> 'correct')
        is distinct from 'array'
  ) or exists (
    select 1
    from jsonb_array_elements(p_questions) as question(value)
    where jsonb_array_length(question.value -> 'source_chunk_ids') = 0
      or jsonb_array_length(question.value -> 'correct') = 0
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
        'single-best-answer',
        'multiple-answer',
        'clinical-vignette'
      )
      or coalesce(question.value ->> 'answer_mode', '') not in (
        'single',
        'multiple'
      )
      or coalesce(
        length(btrim(question.value ->> 'stem')),
        0
      ) not between 20 and 5000
      or coalesce(
        length(btrim(question.value ->> 'explanation')),
        0
      ) not between 20 and 5000
      or jsonb_typeof(question.value -> 'choices')
        is distinct from 'array'
      or jsonb_array_length(question.value -> 'correct') not between 1 and 5
      or (
        question.value ->> 'answer_mode' = 'single'
        and jsonb_array_length(question.value -> 'correct') <> 1
      )
      or (
        question.value ->> 'answer_mode' = 'multiple'
        and jsonb_array_length(question.value -> 'correct') < 2
      )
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
      or (
        select count(distinct correct.value)
        from jsonb_array_elements_text(
          question.value -> 'correct'
        ) as correct(value)
      ) <> jsonb_array_length(question.value -> 'correct')
      or exists (
        select 1
        from jsonb_array_elements_text(
          question.value -> 'correct'
        ) as correct(value)
        where correct.value not in ('A', 'B', 'C', 'D', 'E')
          or not exists (
            select 1
            from jsonb_array_elements(
              question.value -> 'choices'
            ) as choice(value)
            where choice.value ->> 'id' = correct.value
          )
      )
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
      answer_mode,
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
      question.answer_mode,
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
      answer_mode text,
      stem text,
      choices jsonb,
      correct text[],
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
      answer_mode,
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
      'answer_mode', inserted.answer_mode,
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
