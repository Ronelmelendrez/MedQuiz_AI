begin;

alter table public.materials
  add column source_type text not null default 'file'
    check (source_type in ('file', 'text')),
  add column raw_text text,
  add column source_sha256 text
    check (
      source_sha256 is null
      or source_sha256 ~ '^[0-9a-f]{64}$'
    ),
  alter column storage_path drop not null,
  add constraint materials_source_content_check
    check (
      (
        source_type = 'file'
        and storage_path is not null
        and raw_text is null
      )
      or (
        source_type = 'text'
        and storage_path is null
        and raw_text is not null
        and length(btrim(raw_text)) > 0
        and content_type = 'text/plain'
        and source_sha256 is not null
      )
    );

create index materials_text_source_hash_idx
  on public.materials (user_id, source_sha256)
  where source_type = 'text';

alter table public.material_ingestion_jobs
  drop constraint if exists material_ingestion_jobs_origin_check;
alter table public.material_ingestion_jobs
  add constraint material_ingestion_jobs_origin_check
  check (origin in ('upload', 'reprocess', 'legacy_backfill', 'text'));

create table public.app_feature_flags (
  key text primary key,
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into public.app_feature_flags (key, enabled)
values ('paste_text_materials', true);

alter table public.app_feature_flags enable row level security;
create policy "Authenticated users can read feature flags"
  on public.app_feature_flags for select
  to authenticated
  using (true);
grant select on public.app_feature_flags to authenticated;
revoke insert, update, delete on public.app_feature_flags
  from anon, authenticated;

create or replace function public.create_text_material_job(
  p_request_id uuid,
  p_topic_id uuid,
  p_title text,
  p_raw_text text,
  p_source_sha256 text,
  p_allow_duplicate boolean default false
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
  duplicate_title text;
  selected_material_id uuid;
  selected_job_id uuid;
  text_material_count integer;
  text_char_count bigint;
begin
  if requesting_user is null then
    return jsonb_build_object(
      'ok', false,
      'code', 'UNAUTHENTICATED',
      'message', 'Please sign in again.'
    );
  end if;

  if not exists (
    select 1
    from public.app_feature_flags
    where key = 'paste_text_materials'
      and enabled
  ) then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'Pasted text materials are temporarily unavailable.'
    );
  end if;

  if p_request_id is null
    or p_topic_id is null
    or p_title is null
    or length(btrim(p_title)) not between 1 and 120
    or p_raw_text is null
    or length(p_raw_text) not between 1 and 100000
    or length(btrim(p_raw_text)) = 0
    or p_source_sha256 is null
    or p_source_sha256 !~ '^[0-9a-f]{64}$'
  then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'Invalid pasted text material.'
    );
  end if;

  perform 1
  from auth.users
  where id = requesting_user
  for update;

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
      or existing_material.file_name <> btrim(p_title)
      or existing_material.source_sha256 <> p_source_sha256
    then
      return jsonb_build_object(
        'ok', false,
        'code', 'VALIDATION',
        'message', 'This save request was already used for different text.'
      );
    end if;

    return jsonb_build_object(
      'ok', true,
      'duplicate', false,
      'material_id', existing_request.material_id,
      'job_id', existing_request.ingestion_job_id
    );
  end if;

  if not exists (
    select 1
    from public.topics as topic
    where topic.id = p_topic_id
      and topic.user_id = requesting_user
  ) then
    return jsonb_build_object(
      'ok', false,
      'code', 'NOT_FOUND',
      'message', 'Topic not found.'
    );
  end if;

  if not p_allow_duplicate then
    select material.file_name
    into duplicate_title
    from public.materials as material
    where material.user_id = requesting_user
      and material.source_type = 'text'
      and material.source_sha256 = p_source_sha256
    order by material.created_at desc
    limit 1;

    if duplicate_title is not null then
      return jsonb_build_object(
        'ok', true,
        'duplicate', true,
        'existing_title', duplicate_title
      );
    end if;
  end if;

  select
    count(*) filter (where created_at >= now() - interval '24 hours'),
    coalesce(sum(length(raw_text)), 0)
  into text_material_count, text_char_count
  from public.materials
  where user_id = requesting_user
    and source_type = 'text';

  if text_material_count >= 5 then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'You can save up to 5 pasted materials in 24 hours.'
    );
  end if;

  if text_char_count + length(p_raw_text) > 500000 then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'Your pasted-text storage limit has been reached.'
    );
  end if;

  insert into public.materials (
    user_id,
    topic_id,
    file_name,
    content_type,
    byte_size,
    storage_path,
    source_type,
    raw_text,
    source_sha256,
    status
  )
  values (
    requesting_user,
    p_topic_id,
    btrim(p_title),
    'text/plain',
    octet_length(p_raw_text),
    null,
    'text',
    p_raw_text,
    p_source_sha256,
    'uploaded'
  )
  returning id into selected_material_id;

  insert into public.material_ingestion_jobs (
    material_id,
    idempotency_key,
    origin,
    status,
    stage,
    source_sha256
  )
  values (
    selected_material_id,
    p_request_id::text,
    'text',
    'queued',
    'queued',
    p_source_sha256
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

  return jsonb_build_object(
    'ok', true,
    'duplicate', false,
    'material_id', selected_material_id,
    'job_id', selected_job_id
  );
exception
  when unique_violation then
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
        or existing_material.topic_id is distinct from p_topic_id
        or existing_material.file_name is distinct from btrim(p_title)
        or existing_material.source_sha256 is distinct from p_source_sha256
      then
        return jsonb_build_object(
          'ok', false,
          'code', 'VALIDATION',
          'message', 'This save request was already used for different text.'
        );
      end if;

      return jsonb_build_object(
        'ok', true,
        'duplicate', false,
        'material_id', existing_request.material_id,
        'job_id', existing_request.ingestion_job_id
      );
    end if;
    raise;
end;
$function$;

alter function public.create_text_material_job(
  uuid, uuid, text, text, text, boolean
) owner to postgres;
revoke all on function public.create_text_material_job(
  uuid, uuid, text, text, text, boolean
) from public, anon;
grant execute on function public.create_text_material_job(
  uuid, uuid, text, text, text, boolean
) to authenticated;

create or replace function public.delete_material_with_derived_questions(
  p_material_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  requesting_user uuid := auth.uid();
  affected_question_count integer;
begin
  if requesting_user is null then
    return jsonb_build_object(
      'ok', false,
      'code', 'UNAUTHENTICATED',
      'message', 'Please sign in again.'
    );
  end if;

  perform 1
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

  affected_question_count :=
    public.redact_material_derived_questions(p_material_id);

  delete from public.materials
  where id = p_material_id
    and user_id = requesting_user;

  return jsonb_build_object(
    'ok', true,
    'redacted_question_count', affected_question_count
  );
end;
$function$;

alter function public.delete_material_with_derived_questions(uuid)
  owner to postgres;
revoke all on function public.delete_material_with_derived_questions(uuid)
  from public, anon;
grant execute on function public.delete_material_with_derived_questions(uuid)
  to authenticated;

commit;
