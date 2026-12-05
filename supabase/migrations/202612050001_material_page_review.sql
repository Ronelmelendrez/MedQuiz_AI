begin;

create or replace function public.review_material_page(
  p_material_id uuid,
  p_page_id uuid,
  p_corrected_text text,
  p_review_status text,
  p_chunks jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  requesting_user uuid := auth.uid();
  selected_material public.materials%rowtype;
  selected_page public.material_pages%rowtype;
  selected_job public.material_ingestion_jobs%rowtype;
  selected_chunk_set public.material_chunk_sets%rowtype;
  normalized_corrected_text text;
  correction_changed boolean;
  revision_created boolean := false;
  activated boolean := false;
  target_job_id uuid;
  target_chunk_set_id uuid;
  target_page_id uuid;
  next_fencing_token bigint;
  actual_review_status text;
  current_material_review_status text;
  chunk_count bigint;
begin
  if requesting_user is null then
    return jsonb_build_object(
      'ok', false,
      'code', 'UNAUTHENTICATED',
      'message', 'Please sign in again.'
    );
  end if;

  if p_review_status is null
    or p_review_status not in ('pending', 'needs_correction', 'approved')
    or p_corrected_text is null
    or length(p_corrected_text) > 250000
    or p_chunks is null
    or jsonb_typeof(p_chunks) is distinct from 'array'
  then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'The page review data is invalid.'
    );
  end if;
  if jsonb_array_length(p_chunks) > 50000 then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'The replacement chunk data is too large.'
    );
  end if;

  select *
  into selected_material
  from public.materials as material
  where material.id = p_material_id
    and material.user_id = requesting_user
  for update;

  if not found then
    return jsonb_build_object(
      'ok', false,
      'code', 'NOT_FOUND',
      'message', 'Material not found.'
    );
  end if;

  select *
  into selected_page
  from public.material_pages as page
  where page.id = p_page_id
    and page.material_id = selected_material.id
  for update;

  if not found then
    return jsonb_build_object(
      'ok', false,
      'code', 'NOT_FOUND',
      'message', 'Material page not found.'
    );
  end if;

  select *
  into selected_job
  from public.material_ingestion_jobs as job
  where job.id = selected_page.ingestion_job_id
    and job.material_id = selected_material.id
  for update;

  if not found or selected_job.status <> 'completed' then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'The page is not part of a completed ingestion job.'
    );
  end if;

  select *
  into selected_chunk_set
  from public.material_chunk_sets as chunk_set
  where chunk_set.material_id = selected_material.id
    and chunk_set.ingestion_job_id = selected_job.id
  for update;

  if not found
    or selected_chunk_set.status not in ('staging', 'active')
    or (
      selected_material.active_ingestion_job_id is not null
      and selected_material.active_ingestion_job_id
        is distinct from selected_job.id
    )
    or (
      selected_chunk_set.status = 'active'
      and selected_material.active_chunk_set_id <> selected_chunk_set.id
    )
    or (
      selected_chunk_set.status = 'staging'
      and selected_material.active_ingestion_job_id
        is distinct from selected_job.id
    )
  then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'This page belongs to an outdated material revision. Refresh and try again.'
    );
  end if;

  if selected_page.extraction_status <> 'completed'
    or selected_page.original_text is null
  then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'This page has no completed text extraction to review.'
    );
  end if;

  normalized_corrected_text := case
    when p_corrected_text is not distinct from selected_page.original_text
      then null
    else p_corrected_text
  end;
  correction_changed :=
    normalized_corrected_text is distinct from selected_page.corrected_text;

  if selected_chunk_set.status = 'staging'
    or (
      selected_chunk_set.status = 'active'
      and correction_changed
    )
  then
    if jsonb_array_length(p_chunks) = 0
      or exists (
        select 1
        from jsonb_to_recordset(p_chunks) as chunk(
          source_index integer,
          chunk_index integer,
          page integer,
          section_id uuid,
          content text
        )
        left join public.material_pages as page
          on page.material_id = selected_material.id
         and page.ingestion_job_id = selected_job.id
         and page.source_index = chunk.source_index
        where chunk.source_index is null
          or chunk.chunk_index is null
          or chunk.chunk_index < 0
          or chunk.content is null
          or length(chunk.content) = 0
          or page.id is null
          or page.extraction_status <> 'completed'
          or chunk.page is distinct from page.page_number
      )
      or exists (
        select 1
        from jsonb_to_recordset(p_chunks) as chunk(
          source_index integer,
          chunk_index integer,
          page integer,
          section_id uuid,
          content text
        )
        group by chunk.chunk_index
        having count(*) > 1
      )
    then
      return jsonb_build_object(
        'ok', false,
        'code', 'VALIDATION',
        'message', 'The replacement chunk data is invalid.'
      );
    end if;

    select count(*)
    into chunk_count
    from jsonb_to_recordset(p_chunks) as chunk(
      source_index integer,
      chunk_index integer,
      page integer,
      section_id uuid,
      content text
    );

    if exists (
      select 1
      from jsonb_to_recordset(p_chunks) as chunk(
        source_index integer,
        chunk_index integer,
        page integer,
        section_id uuid,
        content text
      )
      having min(chunk.chunk_index) <> 0
        or max(chunk.chunk_index) <> chunk_count - 1
        or count(distinct chunk.chunk_index) <> chunk_count
    )
    then
      return jsonb_build_object(
        'ok', false,
        'code', 'VALIDATION',
        'message', 'Replacement chunk indexes must be contiguous and start at zero.'
      );
    end if;
  end if;

  target_job_id := selected_job.id;
  target_chunk_set_id := selected_chunk_set.id;
  target_page_id := selected_page.id;

  if selected_chunk_set.status = 'active' and correction_changed then
    next_fencing_token := greatest(
      selected_material.ingestion_fencing_token,
      selected_job.fencing_token
    ) + 1;
    target_job_id := gen_random_uuid();

    insert into public.material_ingestion_jobs (
      id,
      material_id,
      idempotency_key,
      origin,
      status,
      stage,
      attempt_count,
      max_attempts,
      fencing_token,
      source_sha256,
      started_at,
      finished_at,
      created_at,
      updated_at
    )
    values (
      target_job_id,
      selected_material.id,
      'review:' || gen_random_uuid()::text,
      'reprocess',
      'completed',
      'awaiting_page_review',
      1,
      3,
      next_fencing_token,
      selected_job.source_sha256,
      now(),
      now(),
      now(),
      now()
    );

    insert into public.material_chunk_sets (
      material_id,
      ingestion_job_id,
      status
    )
    values (
      selected_material.id,
      target_job_id,
      'staging'
    )
    returning id into target_chunk_set_id;

    insert into public.material_pages (
      material_id,
      ingestion_job_id,
      source_index,
      page_number,
      extraction_status,
      extraction_method,
      original_text,
      corrected_text,
      confidence,
      review_status,
      error_code,
      error_message,
      extracted_at,
      reviewed_at,
      reviewed_by
    )
    select
      page.material_id,
      target_job_id,
      page.source_index,
      page.page_number,
      page.extraction_status,
      page.extraction_method,
      page.original_text,
      case
        when page.id = selected_page.id then normalized_corrected_text
        else page.corrected_text
      end,
      page.confidence,
      case
        when page.id = selected_page.id then 'pending'
        else page.review_status
      end,
      page.error_code,
      page.error_message,
      page.extracted_at,
      case
        when page.id = selected_page.id then null
        else page.reviewed_at
      end,
      case
        when page.id = selected_page.id then null
        else page.reviewed_by
      end
    from public.material_pages as page
    where page.material_id = selected_material.id
      and page.ingestion_job_id = selected_job.id
    order by page.source_index;

    select page.id
    into target_page_id
    from public.material_pages as page
    where page.material_id = selected_material.id
      and page.ingestion_job_id = target_job_id
      and page.source_index = selected_page.source_index;

    update public.materials
    set
      active_ingestion_job_id = target_job_id,
      ingestion_fencing_token = next_fencing_token,
      updated_at = now()
    where id = selected_material.id;

    revision_created := true;
  else
    update public.material_pages
    set
      corrected_text = normalized_corrected_text,
      review_status = p_review_status,
      reviewed_at = case
        when p_review_status = 'approved' then now()
        when p_review_status = 'needs_correction' then now()
        else null
      end,
      reviewed_by = case
        when p_review_status in ('approved', 'needs_correction')
          then requesting_user
        else null
      end,
      updated_at = now()
    where id = selected_page.id
    returning review_status into actual_review_status;
  end if;

  if selected_chunk_set.status = 'staging' or revision_created then
    delete from public.material_chunks as chunk
    where chunk.chunk_set_id = target_chunk_set_id;

    insert into public.material_chunks (
      material_id,
      chunk_set_id,
      material_page_id,
      page,
      chunk_index,
      section_id,
      content
    )
    select
      selected_material.id,
      target_chunk_set_id,
      page.id,
      chunk.page,
      chunk.chunk_index,
      chunk.section_id,
      chunk.content
    from jsonb_to_recordset(p_chunks) as chunk(
      source_index integer,
      chunk_index integer,
      page integer,
      section_id uuid,
      content text
    )
    join public.material_pages as page
      on page.material_id = selected_material.id
     and page.ingestion_job_id = target_job_id
     and page.source_index = chunk.source_index;
  end if;

  if not exists (
    select 1
    from public.material_pages as page
    where page.material_id = selected_material.id
      and page.ingestion_job_id = target_job_id
  ) or exists (
    select 1
    from public.material_pages as page
    where page.material_id = selected_material.id
      and page.ingestion_job_id = target_job_id
      and (
        page.extraction_status <> 'completed'
        or page.review_status <> 'approved'
      )
  )
  then
    if selected_chunk_set.status = 'active' and not revision_created then
      update public.materials
      set
        review_status = 'pending',
        reviewed_at = null,
        reviewed_by = null,
        updated_at = now()
      where id = selected_material.id;
    end if;
  elsif selected_chunk_set.status = 'active' and not revision_created then
    update public.materials
    set
      review_status = 'approved',
      reviewed_at = now(),
      reviewed_by = requesting_user,
      updated_at = now()
    where id = selected_material.id;
  elsif revision_created then
    perform public.activate_material_chunk_set_fenced(
      selected_material.id,
      target_job_id,
      target_chunk_set_id,
      next_fencing_token
    );
    activated := true;
  elsif selected_chunk_set.status = 'staging' and not revision_created then
    perform public.activate_material_chunk_set_fenced(
      selected_material.id,
      selected_job.id,
      selected_chunk_set.id,
      selected_material.ingestion_fencing_token
    );
    activated := true;
  end if;

  select material.review_status
  into current_material_review_status
  from public.materials as material
  where material.id = selected_material.id;

  return jsonb_build_object(
    'ok', true,
    'page_id', target_page_id,
    'review_status', coalesce(
      actual_review_status,
      case when revision_created then 'pending' else p_review_status end
    ),
    'revision_created', revision_created,
    'activated', activated,
    'material_review_status', current_material_review_status
  );
end;
$function$;

alter function public.review_material_page(uuid, uuid, text, text, jsonb)
  owner to postgres;
revoke all on function public.review_material_page(uuid, uuid, text, text, jsonb)
  from public, anon;
grant execute on function public.review_material_page(uuid, uuid, text, text, jsonb)
  to authenticated;

commit;
