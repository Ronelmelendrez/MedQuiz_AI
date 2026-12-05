begin;

alter table public.materials
  add column if not exists ingestion_fencing_token bigint not null default 0,
  add column if not exists active_ingestion_job_id uuid;

alter table public.material_ingestion_jobs
  add column if not exists fencing_token bigint not null default 0,
  add column if not exists source_sha256 text
    check (
      source_sha256 is null
      or source_sha256 ~ '^[0-9a-f]{64}$'
    );

alter table public.material_ingestion_jobs
  drop constraint if exists material_ingestion_jobs_origin_check;
alter table public.material_ingestion_jobs
  add constraint material_ingestion_jobs_origin_check
  check (origin in ('upload', 'reprocess', 'legacy_backfill'));

create table if not exists public.material_upload_requests (
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  material_id uuid not null,
  ingestion_job_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, request_id),
  foreign key (material_id, ingestion_job_id)
    references public.material_ingestion_jobs (material_id, id)
    on delete cascade
);

alter table public.material_upload_requests enable row level security;
revoke all on public.material_upload_requests from public, anon, authenticated;

create or replace function public.create_material_upload_job(
  p_request_id uuid,
  p_topic_id uuid,
  p_file_name text,
  p_content_type text,
  p_byte_size bigint,
  p_storage_path text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  requesting_user uuid := auth.uid();
  existing_request public.material_upload_requests%rowtype;
  existing_material public.materials%rowtype;
  selected_material_id uuid;
  selected_job_id uuid;
begin
  if requesting_user is null then
    return jsonb_build_object(
      'ok', false,
      'code', 'UNAUTHENTICATED',
      'message', 'Please sign in again.'
    );
  end if;

  if p_request_id is null
    or p_file_name is null
    or length(btrim(p_file_name)) not between 1 and 255
    or p_byte_size is null
    or p_byte_size not between 1 and 52428800
    or p_content_type is null
    or p_content_type not in (
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    )
    or p_storage_path is null
    or p_storage_path not like
      requesting_user::text || '/' || p_topic_id::text || '/' || p_request_id::text || '.%'
  then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'Invalid upload request.'
    );
  end if;

  select *
  into existing_request
  from public.material_upload_requests
  where user_id = requesting_user
    and request_id = p_request_id;

  if found then
    select *
    into existing_material
    from public.materials
    where id = existing_request.material_id
      and user_id = requesting_user;

    if not found
      or existing_material.topic_id <> p_topic_id
      or existing_material.file_name <> p_file_name
      or existing_material.content_type <> p_content_type
      or existing_material.byte_size <> p_byte_size
      or existing_material.storage_path <> p_storage_path
    then
      return jsonb_build_object(
        'ok', false,
        'code', 'VALIDATION',
        'message', 'Upload request identifier was already used for different content.'
      );
    end if;

    return jsonb_build_object(
      'ok', true,
      'material_id', existing_request.material_id,
      'job_id', existing_request.ingestion_job_id,
      'storage_path', existing_material.storage_path
    );
  end if;

  if not exists (
    select 1
    from public.topics as topic
    where topic.id = p_topic_id
      and topic.user_id = requesting_user
  )
  then
    return jsonb_build_object(
      'ok', false,
      'code', 'NOT_FOUND',
      'message', 'Topic not found.'
    );
  end if;

  begin
    insert into public.materials (
      user_id,
      topic_id,
      file_name,
      content_type,
      byte_size,
      storage_path,
      status
    )
    values (
      requesting_user,
      p_topic_id,
      p_file_name,
      p_content_type,
      p_byte_size,
      p_storage_path,
      'uploaded'
    )
    returning id into selected_material_id;

    insert into public.material_ingestion_jobs (
      material_id,
      idempotency_key,
      origin,
      status,
      stage
    )
    values (
      selected_material_id,
      p_request_id::text,
      'upload',
      'queued',
      'awaiting_upload'
    )
    returning id into selected_job_id;

    insert into public.material_upload_requests (
      user_id,
      request_id,
      material_id,
      ingestion_job_id
    )
    values (
      requesting_user,
      p_request_id,
      selected_material_id,
      selected_job_id
    );
  exception
    when unique_violation then
      select *
      into existing_request
      from public.material_upload_requests
      where user_id = requesting_user
        and request_id = p_request_id;

      if not found then
        raise;
      end if;

      select *
      into existing_material
      from public.materials
      where id = existing_request.material_id
        and user_id = requesting_user;

      if not found
        or existing_material.topic_id <> p_topic_id
        or existing_material.file_name <> p_file_name
        or existing_material.content_type <> p_content_type
        or existing_material.byte_size <> p_byte_size
        or existing_material.storage_path <> p_storage_path
      then
        return jsonb_build_object(
          'ok', false,
          'code', 'VALIDATION',
          'message', 'Upload request identifier was already used for different content.'
        );
      end if;

      return jsonb_build_object(
        'ok', true,
        'material_id', existing_request.material_id,
        'job_id', existing_request.ingestion_job_id,
        'storage_path', existing_material.storage_path
      );
  end;

  return jsonb_build_object(
    'ok', true,
    'material_id', selected_material_id,
    'job_id', selected_job_id,
    'storage_path', p_storage_path
  );
end;
$function$;

alter function public.create_material_upload_job(
  uuid, uuid, text, text, bigint, text
) owner to postgres;
revoke all on function public.create_material_upload_job(
  uuid, uuid, text, text, bigint, text
) from public, anon;
grant execute on function public.create_material_upload_job(
  uuid, uuid, text, text, bigint, text
) to authenticated;

create or replace function public.create_material_reprocessing_job(
  p_material_id uuid,
  p_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  requesting_user uuid := auth.uid();
  selected_material public.materials%rowtype;
  existing_request public.material_upload_requests%rowtype;
  selected_job_id uuid;
begin
  if requesting_user is null then
    return jsonb_build_object(
      'ok', false,
      'code', 'UNAUTHENTICATED',
      'message', 'Please sign in again.'
    );
  end if;

  if p_request_id is null then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'Invalid processing request.'
    );
  end if;

  select *
  into existing_request
  from public.material_upload_requests
  where user_id = requesting_user
    and request_id = p_request_id;

  if found then
    if existing_request.material_id <> p_material_id then
      return jsonb_build_object(
        'ok', false,
        'code', 'VALIDATION',
        'message', 'Processing request does not match this material.'
      );
    end if;

    return jsonb_build_object(
      'ok', true,
      'material_id', existing_request.material_id,
      'job_id', existing_request.ingestion_job_id
    );
  end if;

  select *
  into selected_material
  from public.materials
  where id = p_material_id
    and user_id = requesting_user
  for update;

  if not found then
    return jsonb_build_object(
      'ok', false,
      'code', 'NOT_FOUND',
      'message', 'Material not found.'
    );
  end if;

  begin
    insert into public.material_ingestion_jobs (
      material_id,
      idempotency_key,
      origin,
      status,
      stage
    )
    values (
      p_material_id,
      p_request_id::text,
      'reprocess',
      'queued',
      'queued'
    )
    returning id into selected_job_id;

    insert into public.material_upload_requests (
      user_id,
      request_id,
      material_id,
      ingestion_job_id
    )
    values (
      requesting_user,
      p_request_id,
      p_material_id,
      selected_job_id
    );
  exception
    when unique_violation then
      select *
      into existing_request
      from public.material_upload_requests
      where user_id = requesting_user
        and request_id = p_request_id;

      if not found then
        raise;
      end if;

      if existing_request.material_id <> p_material_id then
        return jsonb_build_object(
          'ok', false,
          'code', 'VALIDATION',
          'message', 'Processing request identifier was already used for a different material.'
        );
      end if;

      return jsonb_build_object(
        'ok', true,
        'material_id', existing_request.material_id,
        'job_id', existing_request.ingestion_job_id
      );
  end;

  return jsonb_build_object(
    'ok', true,
    'material_id', p_material_id,
    'job_id', selected_job_id
  );
end;
$function$;

alter function public.create_material_reprocessing_job(uuid, uuid)
  owner to postgres;
revoke all on function public.create_material_reprocessing_job(uuid, uuid)
  from public, anon;
grant execute on function public.create_material_reprocessing_job(uuid, uuid)
  to authenticated;

create or replace function public.claim_material_ingestion_job(
  p_job_id uuid,
  p_lease_seconds integer default 300
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  requesting_user uuid := auth.uid();
  selected_job public.material_ingestion_jobs%rowtype;
  selected_material public.materials%rowtype;
  active_job public.material_ingestion_jobs%rowtype;
  new_fencing_token bigint;
  new_chunk_set_id uuid;
begin
  if requesting_user is null then
    return jsonb_build_object(
      'ok', false,
      'code', 'UNAUTHENTICATED',
      'message', 'Please sign in again.'
    );
  end if;

  if p_lease_seconds is null or p_lease_seconds not between 30 and 900 then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'Invalid ingestion lease duration.'
    );
  end if;

  select material.*
  into selected_material
  from public.materials as material
  join public.material_ingestion_jobs as job
    on job.material_id = material.id
  where job.id = p_job_id
    and material.user_id = requesting_user
  for update of material;

  if not found then
    return jsonb_build_object(
      'ok', false,
      'code', 'NOT_FOUND',
      'message', 'Ingestion job not found.'
    );
  end if;

  select *
  into selected_job
  from public.material_ingestion_jobs
  where id = p_job_id
    and material_id = selected_material.id
  for update;

  if selected_material.active_ingestion_job_id is not null
    and selected_material.active_ingestion_job_id <> p_job_id
  then
    select *
    into active_job
    from public.material_ingestion_jobs
    where id = selected_material.active_ingestion_job_id
      and material_id = selected_material.id
    for update;

    if found
      and active_job.status = 'processing'
      and active_job.lease_expires_at > now()
    then
      return jsonb_build_object(
        'ok', false,
        'code', 'VALIDATION',
        'message', 'Another ingestion job is already processing this material.'
      );
    end if;

    if found
      and active_job.status = 'processing'
      and active_job.lease_expires_at <= now()
      and active_job.attempt_count < active_job.max_attempts
    then
      return jsonb_build_object(
        'ok', false,
        'code', 'VALIDATION',
        'message', 'Resume the expired ingestion job before starting another.'
      );
    end if;

    if found and active_job.status = 'processing' then
      update public.material_ingestion_jobs
      set
        status = 'failed',
        stage = 'retry_limit_reached',
        error_code = 'RETRY_LIMIT_REACHED',
        error_message = 'The ingestion job exhausted its attempts.',
        lease_expires_at = null,
        finished_at = now(),
        updated_at = now()
      where id = active_job.id;
    end if;
  end if;

  if selected_job.status in ('completed', 'cancelled')
    or selected_job.attempt_count >= selected_job.max_attempts
    or (
      selected_job.status = 'processing'
      and selected_job.lease_expires_at > now()
    )
  then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'This ingestion job cannot be claimed.'
    );
  end if;

  new_fencing_token := selected_material.ingestion_fencing_token + 1;

  delete from public.material_chunk_sets
  where material_id = selected_material.id
    and ingestion_job_id = p_job_id
    and status = 'staging';

  delete from public.material_pages
  where material_id = selected_material.id
    and ingestion_job_id = p_job_id;

  insert into public.material_chunk_sets (
    material_id,
    ingestion_job_id,
    status
  )
  values (
    selected_material.id,
    p_job_id,
    'staging'
  )
  returning id into new_chunk_set_id;

  update public.materials
  set
    ingestion_fencing_token = new_fencing_token,
    active_ingestion_job_id = p_job_id,
    status = case
      when active_chunk_set_id is null then 'parsing'
      else status
    end,
    updated_at = now()
  where id = selected_material.id;

  update public.material_ingestion_jobs
  set
    status = 'processing',
    stage = 'extracting',
    attempt_count = attempt_count + 1,
    fencing_token = new_fencing_token,
    lease_expires_at = now() + make_interval(secs => p_lease_seconds),
    heartbeat_at = now(),
    error_code = null,
    error_message = null,
    started_at = coalesce(started_at, now()),
    finished_at = null,
    updated_at = now()
  where id = p_job_id;

  return jsonb_build_object(
    'ok', true,
    'job_id', p_job_id,
    'material_id', selected_material.id,
    'fencing_token', new_fencing_token,
    'chunk_set_id', new_chunk_set_id,
    'attempt_count', selected_job.attempt_count + 1,
    'lease_expires_at', now() + make_interval(secs => p_lease_seconds)
  );
end;
$function$;

alter function public.claim_material_ingestion_job(uuid, integer)
  owner to postgres;
revoke all on function public.claim_material_ingestion_job(uuid, integer)
  from public, anon;
grant execute on function public.claim_material_ingestion_job(uuid, integer)
  to authenticated;

create or replace function public.renew_material_ingestion_lease(
  p_job_id uuid,
  p_fencing_token bigint,
  p_lease_seconds integer default 300
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  requesting_user uuid := auth.uid();
  selected_material public.materials%rowtype;
  selected_job public.material_ingestion_jobs%rowtype;
begin
  if requesting_user is null then
    return jsonb_build_object(
      'ok', false,
      'code', 'UNAUTHENTICATED',
      'message', 'Please sign in again.'
    );
  end if;

  if p_lease_seconds is null or p_lease_seconds not between 30 and 900 then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'Invalid ingestion lease duration.'
    );
  end if;

  select material.*
  into selected_material
  from public.materials as material
  where material.user_id = requesting_user
    and material.active_ingestion_job_id = p_job_id
    and material.ingestion_fencing_token = p_fencing_token
  for update;

  if not found then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'This ingestion attempt is no longer current.'
    );
  end if;

  select *
  into selected_job
  from public.material_ingestion_jobs
  where id = p_job_id
    and material_id = selected_material.id
    and fencing_token = p_fencing_token
  for update;

  if not found
    or selected_job.status <> 'processing'
    or selected_job.lease_expires_at <= now()
  then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'The ingestion lease expired or was superseded.'
    );
  end if;

  update public.material_ingestion_jobs
  set
    heartbeat_at = now(),
    lease_expires_at = now() + make_interval(secs => p_lease_seconds),
    updated_at = now()
  where id = p_job_id;

  return jsonb_build_object(
    'ok', true,
    'lease_expires_at', now() + make_interval(secs => p_lease_seconds)
  );
end;
$function$;

alter function public.renew_material_ingestion_lease(uuid, bigint, integer)
  owner to postgres;
revoke all on function public.renew_material_ingestion_lease(uuid, bigint, integer)
  from public, anon;
grant execute on function public.renew_material_ingestion_lease(uuid, bigint, integer)
  to authenticated;

create or replace function public.persist_material_ingestion_batch(
  p_job_id uuid,
  p_fencing_token bigint,
  p_source_sha256 text,
  p_pages jsonb,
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
  selected_job public.material_ingestion_jobs%rowtype;
  selected_chunk_set_id uuid;
  page_count integer;
  chunk_count integer;
begin
  if requesting_user is null then
    return jsonb_build_object(
      'ok', false,
      'code', 'UNAUTHENTICATED',
      'message', 'Please sign in again.'
    );
  end if;

  if p_source_sha256 is null
    or p_source_sha256 !~ '^[0-9a-f]{64}$'
    or jsonb_typeof(p_pages) is distinct from 'array'
    or jsonb_typeof(p_chunks) is distinct from 'array'
  then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'Invalid extracted content batch.'
    );
  end if;

  page_count := jsonb_array_length(p_pages);
  chunk_count := jsonb_array_length(p_chunks);
  if page_count < 1
    or page_count > 100
    or chunk_count > 5000
  then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'Extracted content batch is too large.'
    );
  end if;

  select material.*
  into selected_material
  from public.materials as material
  where material.user_id = requesting_user
    and material.active_ingestion_job_id = p_job_id
    and material.ingestion_fencing_token = p_fencing_token
  for update;

  if not found then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'This ingestion attempt is no longer current.'
    );
  end if;

  select *
  into selected_job
  from public.material_ingestion_jobs
  where id = p_job_id
    and material_id = selected_material.id
    and fencing_token = p_fencing_token
  for update;

  if not found
    or selected_job.status <> 'processing'
    or selected_job.lease_expires_at <= now()
  then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'The ingestion lease expired or was superseded.'
    );
  end if;

  if selected_job.source_sha256 is not null
    and selected_job.source_sha256 <> p_source_sha256
  then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'The uploaded file changed during retry. Start a new ingestion job.'
    );
  end if;

  selected_chunk_set_id := (
    select chunk_set.id
    from public.material_chunk_sets as chunk_set
    where chunk_set.material_id = selected_material.id
      and chunk_set.ingestion_job_id = p_job_id
      and chunk_set.status = 'staging'
  );

  if selected_chunk_set_id is null then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'The staged chunk set is no longer available.'
    );
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_pages) as page(
      source_index integer,
      page_number integer,
      extraction_status text,
      extraction_method text,
      original_text text,
      confidence numeric
    )
    where page.source_index is null
      or page.source_index < 1
      or page.extraction_status not in ('completed', 'missing')
      or (
        page.extraction_status = 'completed'
        and (
          page.extraction_method is null
          or page.extraction_method not in (
            'pdf_text', 'ocr', 'docx_text', 'pptx_text'
          )
          or page.original_text is null
          or page.confidence is not null
            and page.confidence not between 0 and 1
          or page.extraction_method = 'ocr'
            and page.confidence is null
        )
      )
      or (
        page.extraction_status = 'missing'
        and (
          page.extraction_method is not null
          or page.original_text is not null
          or page.confidence is not null
        )
      )
  ) or exists (
    select 1
    from jsonb_to_recordset(p_pages) as page(
      source_index integer,
      page_number integer,
      extraction_status text,
      extraction_method text,
      original_text text,
      confidence numeric
    )
    group by page.source_index
    having count(*) > 1
  )
  then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'Page extraction data is invalid.'
    );
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_chunks) as chunk(
      source_index integer,
      chunk_index integer,
      page integer,
      section_id uuid,
      content text
    )
    left join jsonb_to_recordset(p_pages) as page(
      source_index integer,
      page_number integer,
      extraction_status text,
      extraction_method text,
      original_text text,
      confidence numeric
    ) on page.source_index = chunk.source_index
    where chunk.source_index is null
      or chunk.chunk_index is null
      or chunk.chunk_index < 0
      or chunk.content is null
      or length(chunk.content) = 0
      or page.source_index is null
      or page.extraction_status <> 'completed'
      or chunk.page is distinct from page.page_number
  ) or exists (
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
      'message', 'Staged chunks are invalid.'
    );
  end if;

  update public.material_ingestion_jobs
  set
    source_sha256 = coalesce(source_sha256, p_source_sha256),
    stage = 'staging_pages',
    updated_at = now()
  where id = p_job_id;

  insert into public.material_pages (
    material_id,
    ingestion_job_id,
    source_index,
    page_number,
    extraction_status,
    extraction_method,
    original_text,
    confidence,
    review_status,
    extracted_at
  )
  select
    selected_material.id,
    p_job_id,
    page.source_index,
    page.page_number,
    page.extraction_status,
    page.extraction_method,
    page.original_text,
    page.confidence,
    'pending',
    now()
  from jsonb_to_recordset(p_pages) as page(
    source_index integer,
    page_number integer,
    extraction_status text,
    extraction_method text,
    original_text text,
    confidence numeric
  )
  on conflict (ingestion_job_id, source_index)
  do update set
    page_number = excluded.page_number,
    extraction_status = excluded.extraction_status,
    extraction_method = excluded.extraction_method,
    original_text = excluded.original_text,
    confidence = excluded.confidence,
    extracted_at = coalesce(
      public.material_pages.extracted_at,
      excluded.extracted_at
    ),
    updated_at = now();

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
    selected_chunk_set_id,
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
   and page.ingestion_job_id = p_job_id
   and page.source_index = chunk.source_index
  on conflict (chunk_set_id, chunk_index)
    where chunk_set_id is not null
  do update set
    material_page_id = excluded.material_page_id,
    page = excluded.page,
    section_id = excluded.section_id,
    content = excluded.content;

  return jsonb_build_object(
    'ok', true,
    'pages_persisted', page_count,
    'chunks_persisted', chunk_count
  );
exception
  when data_exception or integrity_constraint_violation then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'Extracted content failed database validation.'
    );
end;
$function$;

alter function public.persist_material_ingestion_batch(
  uuid, bigint, text, jsonb, jsonb
) owner to postgres;
revoke all on function public.persist_material_ingestion_batch(
  uuid, bigint, text, jsonb, jsonb
) from public, anon;
grant execute on function public.persist_material_ingestion_batch(
  uuid, bigint, text, jsonb, jsonb
) to authenticated;

create or replace function public.fail_material_ingestion_attempt(
  p_job_id uuid,
  p_fencing_token bigint,
  p_error_code text,
  p_error_message text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  requesting_user uuid := auth.uid();
  selected_material public.materials%rowtype;
  selected_job public.material_ingestion_jobs%rowtype;
begin
  if requesting_user is null then
    return jsonb_build_object(
      'ok', false,
      'code', 'UNAUTHENTICATED',
      'message', 'Please sign in again.'
    );
  end if;

  select material.*
  into selected_material
  from public.materials as material
  where material.user_id = requesting_user
    and material.active_ingestion_job_id = p_job_id
    and material.ingestion_fencing_token = p_fencing_token
  for update;

  if not found then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'This ingestion attempt is no longer current.'
    );
  end if;

  select *
  into selected_job
  from public.material_ingestion_jobs
  where id = p_job_id
    and material_id = selected_material.id
    and fencing_token = p_fencing_token
  for update;

  if not found or selected_job.status <> 'processing' then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'This ingestion attempt is no longer active.'
    );
  end if;

  update public.material_ingestion_jobs
  set
    status = 'failed',
    stage = 'failed',
    lease_expires_at = null,
    error_code = left(coalesce(p_error_code, 'INGESTION_FAILED'), 80),
    error_message = left(coalesce(p_error_message, 'Document processing failed.'), 500),
    finished_at = now(),
    updated_at = now()
  where id = p_job_id;

  update public.materials
  set
    status = case
      when active_chunk_set_id is null then 'failed'
      else status
    end,
    active_ingestion_job_id = null,
    updated_at = now()
  where id = selected_material.id;

  return jsonb_build_object('ok', true);
end;
$function$;

alter function public.fail_material_ingestion_attempt(uuid, bigint, text, text)
  owner to postgres;
revoke all on function public.fail_material_ingestion_attempt(uuid, bigint, text, text)
  from public, anon;
grant execute on function public.fail_material_ingestion_attempt(uuid, bigint, text, text)
  to authenticated;

create or replace function public.fail_material_upload(
  p_material_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  requesting_user uuid := auth.uid();
  selected_material public.materials%rowtype;
  selected_job_id uuid;
begin
  if requesting_user is null then
    return jsonb_build_object(
      'ok', false,
      'code', 'UNAUTHENTICATED',
      'message', 'Please sign in again.'
    );
  end if;

  select *
  into selected_material
  from public.materials
  where id = p_material_id
    and user_id = requesting_user
  for update;

  if not found then
    return jsonb_build_object(
      'ok', false,
      'code', 'NOT_FOUND',
      'message', 'Material not found.'
    );
  end if;

  select id
  into selected_job_id
  from public.material_ingestion_jobs
  where material_id = p_material_id
    and status = 'queued'
    and stage = 'awaiting_upload'
  order by created_at desc
  limit 1
  for update;

  if not found then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'The upload is no longer waiting for a file.'
    );
  end if;

  update public.material_ingestion_jobs
  set
    status = 'failed',
    stage = 'upload_failed',
    error_code = 'UPLOAD_FAILED',
    error_message = 'The uploaded file was not received.',
    finished_at = now(),
    updated_at = now()
  where id = selected_job_id;

  update public.materials
  set status = 'failed', updated_at = now()
  where id = p_material_id
    and active_chunk_set_id is null;

  return jsonb_build_object('ok', true);
end;
$function$;

alter function public.fail_material_upload(uuid) owner to postgres;
revoke all on function public.fail_material_upload(uuid)
  from public, anon;
grant execute on function public.fail_material_upload(uuid)
  to authenticated;

create or replace function public.activate_material_chunk_set_fenced(
  p_material_id uuid,
  p_ingestion_job_id uuid,
  p_chunk_set_id uuid,
  p_fencing_token bigint
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  requesting_user uuid := auth.uid();
  selected_job_token bigint;
  selected_job_status text;
  selected_material_token bigint;
  selected_active_job_id uuid;
begin
  if requesting_user is null then
    raise exception 'Authentication is required.';
  end if;

  select material.ingestion_fencing_token, material.active_ingestion_job_id
  into selected_material_token, selected_active_job_id
  from public.materials as material
  where material.id = p_material_id
    and material.user_id = requesting_user
  for update;

  if not found then
    raise exception 'Material not found.';
  end if;

  select job.fencing_token, job.status
  into selected_job_token, selected_job_status
  from public.material_ingestion_jobs as job
  where job.id = p_ingestion_job_id
    and job.material_id = p_material_id
  for update;

  if not found
    or selected_active_job_id is distinct from p_ingestion_job_id
    or selected_material_token <> p_fencing_token
    or selected_job_token <> p_fencing_token
    or selected_job_status <> 'completed'
  then
    raise exception 'The ingestion job is stale or has not completed.';
  end if;

  perform public.activate_material_chunk_set(
    p_material_id,
    p_ingestion_job_id,
    p_chunk_set_id
  );
end;
$function$;

alter function public.activate_material_chunk_set_fenced(uuid, uuid, uuid, bigint)
  owner to postgres;
revoke all on function public.activate_material_chunk_set_fenced(uuid, uuid, uuid, bigint)
  from public, anon;
grant execute on function public.activate_material_chunk_set_fenced(uuid, uuid, uuid, bigint)
  to authenticated;
revoke all on function public.activate_material_chunk_set(uuid, uuid, uuid)
  from public, anon, authenticated;

create or replace function public.invalidate_material_approval_on_page_review_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.corrected_text is distinct from old.corrected_text then
    new.review_status := 'pending';
    new.reviewed_at := null;
    new.reviewed_by := null;
  end if;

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

    update public.materials as material
    set
      review_status = 'pending',
      reviewed_at = null,
      reviewed_by = null,
      updated_at = now()
    where material.id = old.material_id
      and material.review_status = 'approved'
      and exists (
        select 1
        from public.material_chunk_sets as chunk_set
        where chunk_set.id = material.active_chunk_set_id
          and chunk_set.material_id = material.id
          and chunk_set.ingestion_job_id = old.ingestion_job_id
          and chunk_set.status = 'active'
      );
  end if;

  return new;
end;
$function$;

alter function public.invalidate_material_approval_on_page_review_change()
  owner to postgres;

create or replace function public.complete_material_ingestion_job(
  p_job_id uuid,
  p_fencing_token bigint,
  p_page_count integer,
  p_source_count integer,
  p_outline_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  requesting_user uuid := auth.uid();
  selected_material public.materials%rowtype;
  selected_job public.material_ingestion_jobs%rowtype;
  selected_chunk_set_id uuid;
  actual_page_count integer;
  actual_chunk_count integer;
begin
  if requesting_user is null then
    return jsonb_build_object(
      'ok', false,
      'code', 'UNAUTHENTICATED',
      'message', 'Please sign in again.'
    );
  end if;

  if p_source_count is null
    or p_source_count < 1
    or p_source_count > 10000
    or p_page_count is not null and p_page_count < 1
    or p_page_count > 10000
    or p_outline_items is null
    or jsonb_typeof(p_outline_items) is distinct from 'array'
  then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'Invalid ingestion completion data.'
    );
  end if;

  if jsonb_array_length(p_outline_items) > 100 then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'The generated outline is too large.'
    );
  end if;

  select material.*
  into selected_material
  from public.materials as material
  where material.user_id = requesting_user
    and material.active_ingestion_job_id = p_job_id
    and material.ingestion_fencing_token = p_fencing_token
  for update;

  if not found then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'This ingestion attempt is no longer current.'
    );
  end if;

  select *
  into selected_job
  from public.material_ingestion_jobs
  where id = p_job_id
    and material_id = selected_material.id
    and fencing_token = p_fencing_token
  for update;

  if not found
    or selected_job.status <> 'processing'
    or selected_job.lease_expires_at <= now()
  then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'The ingestion lease expired or was superseded.'
    );
  end if;

  selected_chunk_set_id := (
    select chunk_set.id
    from public.material_chunk_sets as chunk_set
    where chunk_set.material_id = selected_material.id
      and chunk_set.ingestion_job_id = p_job_id
      and chunk_set.status = 'staging'
  );

  select count(*)
  into actual_page_count
  from public.material_pages as page
  where page.material_id = selected_material.id
    and page.ingestion_job_id = p_job_id;

  if selected_chunk_set_id is null
    or actual_page_count <> p_source_count
    or exists (
      select 1
      from generate_series(1, p_source_count) as expected(source_index)
      where not exists (
        select 1
        from public.material_pages as page
        where page.material_id = selected_material.id
          and page.ingestion_job_id = p_job_id
          and page.source_index = expected.source_index
      )
    )
    or exists (
      select 1
      from public.material_pages as page
      where page.material_id = selected_material.id
        and page.ingestion_job_id = p_job_id
        and page.extraction_status not in ('completed', 'missing')
    )
  then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'Not every source page was staged.'
    );
  end if;

  select count(*)
  into actual_chunk_count
  from public.material_chunks as chunk
  where chunk.material_id = selected_material.id
    and chunk.chunk_set_id = selected_chunk_set_id;

  if actual_chunk_count = 0
    or exists (
      select 1
      from public.material_chunks as chunk
      where chunk.material_id = selected_material.id
        and chunk.chunk_set_id = selected_chunk_set_id
      group by chunk.chunk_set_id
      having min(chunk.chunk_index) <> 0
        or max(chunk.chunk_index) <> count(*) - 1
        or count(distinct chunk.chunk_index) <> count(*)
    )
  then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'The staged chunk set is empty or incomplete.'
    );
  end if;

  if selected_material.active_chunk_set_id is null then
    insert into public.material_outlines (
      material_id,
      user_id,
      items,
      status,
      updated_at
    )
    values (
      selected_material.id,
      requesting_user,
      p_outline_items,
      'generated',
      now()
    )
    on conflict (material_id)
    do update set
      items = excluded.items,
      status = excluded.status,
      updated_at = excluded.updated_at;
  end if;

  update public.materials
  set
    status = case
      when active_chunk_set_id is null then 'ready'
      else status
    end,
    page_count = coalesce(p_page_count, page_count),
    updated_at = now()
  where id = selected_material.id;

  update public.material_ingestion_jobs
  set
    status = 'completed',
    stage = 'awaiting_page_review',
    lease_expires_at = null,
    heartbeat_at = now(),
    error_code = null,
    error_message = null,
    finished_at = now(),
    updated_at = now()
  where id = p_job_id;

  return jsonb_build_object(
    'ok', true,
    'chunk_set_id', selected_chunk_set_id,
    'page_count', actual_page_count,
    'chunk_count', actual_chunk_count,
    'awaiting_page_review', true
  );
end;
$function$;

alter function public.complete_material_ingestion_job(
  uuid, bigint, integer, integer, jsonb
) owner to postgres;
revoke all on function public.complete_material_ingestion_job(
  uuid, bigint, integer, integer, jsonb
) from public, anon;
grant execute on function public.complete_material_ingestion_job(
  uuid, bigint, integer, integer, jsonb
) to authenticated;

revoke insert, update, delete on public.material_ingestion_jobs
  from authenticated;
revoke insert, update, delete on public.material_pages
  from authenticated;
revoke insert, update, delete on public.material_chunk_sets
  from authenticated;
revoke insert, update, delete on public.material_chunks
  from authenticated;

commit;
