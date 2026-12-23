begin;

alter table public.materials
  add column subject_id uuid;

update public.materials material
set subject_id = topic.subject_id
from public.topics topic
where topic.id = material.topic_id;

alter table public.materials
  alter column subject_id set not null,
  alter column topic_id drop not null,
  add constraint materials_subject_id_fkey
    foreign key (subject_id) references public.subjects(id) on delete cascade;

alter table public.materials
  drop constraint materials_topic_id_fkey,
  add constraint materials_topic_id_fkey
    foreign key (topic_id) references public.topics(id) on delete set null;

create index materials_subject_id_idx on public.materials (subject_id);

create or replace function public.assign_material_subject()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  topic_subject_id uuid;
begin
  if new.topic_id is not null then
    select topic.subject_id
    into topic_subject_id
    from public.topics topic
    where topic.id = new.topic_id
      and topic.user_id = new.user_id;

    if topic_subject_id is null then
      raise exception 'Topic not found.'
        using errcode = '23503';
    end if;

    new.subject_id := topic_subject_id;
  elsif not exists (
    select 1
    from public.subjects subject
    where subject.id = new.subject_id
      and (subject.is_system or subject.user_id = new.user_id)
  ) then
    raise exception 'Subject not found.'
      using errcode = '23503';
  end if;

  return new;
end;
$function$;

alter function public.assign_material_subject() owner to postgres;
revoke all on function public.assign_material_subject() from public, anon, authenticated;

create trigger materials_assign_subject
  before insert or update of topic_id, subject_id, user_id
  on public.materials
  for each row execute function public.assign_material_subject();

create or replace function public.create_unassigned_material_upload_job(
  p_request_id uuid,
  p_subject_id uuid,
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
      'ok', false, 'code', 'UNAUTHENTICATED',
      'message', 'Please sign in again.'
    );
  end if;

  if p_request_id is null
    or p_subject_id is null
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
      requesting_user::text || '/no-topic/' || p_request_id::text || '.%'
  then
    return jsonb_build_object(
      'ok', false, 'code', 'VALIDATION',
      'message', 'Invalid upload request.'
    );
  end if;

  if not exists (
    select 1
    from public.subjects subject
    where subject.id = p_subject_id
      and (subject.is_system or subject.user_id = requesting_user)
  ) then
    return jsonb_build_object(
      'ok', false, 'code', 'NOT_FOUND',
      'message', 'Subject not found.'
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
    from public.materials material
    where id = existing_request.material_id
      and user_id = requesting_user;

    if not found
      or existing_material.topic_id is not null
      or existing_material.subject_id <> p_subject_id
      or existing_material.file_name <> p_file_name
      or existing_material.content_type <> p_content_type
      or existing_material.byte_size <> p_byte_size
      or existing_material.storage_path <> p_storage_path
    then
      return jsonb_build_object(
        'ok', false, 'code', 'VALIDATION',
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

  begin
    insert into public.materials (
      user_id, subject_id, topic_id, file_name, content_type,
      byte_size, storage_path, status
    )
    values (
      requesting_user, p_subject_id, null, p_file_name, p_content_type,
      p_byte_size, p_storage_path, 'uploaded'
    )
    returning id into selected_material_id;

    insert into public.material_ingestion_jobs (
      material_id, idempotency_key, origin, status, stage
    )
    values (
      selected_material_id, p_request_id::text, 'upload', 'queued', 'awaiting_upload'
    )
    returning id into selected_job_id;

    insert into public.material_upload_requests (
      user_id, request_id, material_id, ingestion_job_id
    )
    values (
      requesting_user, p_request_id, selected_material_id, selected_job_id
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
      from public.materials material
      where id = existing_request.material_id
        and user_id = requesting_user;

      if not found
        or existing_material.topic_id is not null
        or existing_material.subject_id <> p_subject_id
        or existing_material.file_name <> p_file_name
        or existing_material.content_type <> p_content_type
        or existing_material.byte_size <> p_byte_size
        or existing_material.storage_path <> p_storage_path
      then
        return jsonb_build_object(
          'ok', false, 'code', 'VALIDATION',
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

alter function public.create_unassigned_material_upload_job(
  uuid, uuid, text, text, bigint, text
) owner to postgres;
revoke all on function public.create_unassigned_material_upload_job(
  uuid, uuid, text, text, bigint, text
) from public, anon;
grant execute on function public.create_unassigned_material_upload_job(
  uuid, uuid, text, text, bigint, text
) to authenticated;

create or replace function public.create_unassigned_text_material_job(
  p_request_id uuid,
  p_subject_id uuid,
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
      'ok', false, 'code', 'UNAUTHENTICATED',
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
      'ok', false, 'code', 'VALIDATION',
      'message', 'Pasted text materials are temporarily unavailable.'
    );
  end if;

  if p_request_id is null
    or p_subject_id is null
    or p_title is null
    or length(btrim(p_title)) not between 1 and 120
    or p_raw_text is null
    or length(p_raw_text) not between 1 and 100000
    or length(btrim(p_raw_text)) = 0
    or p_source_sha256 is null
    or p_source_sha256 !~ '^[0-9a-f]{64}$'
  then
    return jsonb_build_object(
      'ok', false, 'code', 'VALIDATION',
      'message', 'Invalid pasted text material.'
    );
  end if;

  if not exists (
    select 1
    from public.subjects subject
    where subject.id = p_subject_id
      and (subject.is_system or subject.user_id = requesting_user)
  ) then
    return jsonb_build_object(
      'ok', false, 'code', 'NOT_FOUND',
      'message', 'Subject not found.'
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
      or existing_material.topic_id is not null
      or existing_material.subject_id <> p_subject_id
      or existing_material.file_name <> btrim(p_title)
      or existing_material.source_sha256 <> p_source_sha256
    then
      return jsonb_build_object(
        'ok', false, 'code', 'VALIDATION',
        'message', 'This save request was already used for different text.'
      );
    end if;

    return jsonb_build_object(
      'ok', true, 'duplicate', false,
      'material_id', existing_request.material_id,
      'job_id', existing_request.ingestion_job_id
    );
  end if;

  if not p_allow_duplicate then
    select material.file_name
    into duplicate_title
    from public.materials material
    where material.user_id = requesting_user
      and material.source_type = 'text'
      and material.source_sha256 = p_source_sha256
    order by material.created_at desc
    limit 1;

    if duplicate_title is not null then
      return jsonb_build_object(
        'ok', true, 'duplicate', true,
        'existing_title', duplicate_title
      );
    end if;
  end if;

  select
    count(*) filter (
      where material.created_at >= now() - interval '24 hours'
    ),
    coalesce(sum(length(material.raw_text)), 0)
  into text_material_count, text_char_count
  from public.materials material
  where material.user_id = requesting_user
    and material.source_type = 'text';

  if text_material_count >= 5 then
    return jsonb_build_object(
      'ok', false, 'code', 'VALIDATION',
      'message', 'You can save up to 5 pasted materials in 24 hours.'
    );
  end if;

  if text_char_count + length(p_raw_text) > 500000 then
    return jsonb_build_object(
      'ok', false, 'code', 'VALIDATION',
      'message', 'Your pasted-text storage limit has been reached.'
    );
  end if;

  insert into public.materials (
    user_id, subject_id, topic_id, file_name, content_type, byte_size,
    storage_path, source_type, raw_text, source_sha256, status
  )
  values (
    requesting_user, p_subject_id, null, btrim(p_title), 'text/plain',
    octet_length(p_raw_text), null, 'text', p_raw_text, p_source_sha256, 'uploaded'
  )
  returning id into selected_material_id;

  insert into public.material_ingestion_jobs (
    material_id, idempotency_key, origin, status, stage, source_sha256
  )
  values (
    selected_material_id, p_request_id::text, 'text', 'queued', 'queued',
    p_source_sha256
  )
  returning id into selected_job_id;

  insert into public.material_upload_requests (
    user_id, request_id, material_id, ingestion_job_id
  )
  values (
    requesting_user, p_request_id, selected_material_id, selected_job_id
  );

  return jsonb_build_object(
    'ok', true, 'duplicate', false,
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
      from public.materials material
      where id = existing_request.material_id
        and user_id = requesting_user;

      if not found
        or existing_material.topic_id is not null
        or existing_material.subject_id is distinct from p_subject_id
        or existing_material.file_name is distinct from btrim(p_title)
        or existing_material.source_sha256 is distinct from p_source_sha256
      then
        return jsonb_build_object(
          'ok', false, 'code', 'VALIDATION',
          'message', 'This save request was already used for different text.'
        );
      end if;

      return jsonb_build_object(
        'ok', true, 'duplicate', false,
        'material_id', existing_request.material_id,
        'job_id', existing_request.ingestion_job_id
      );
    end if;
    raise;
end;
$function$;

alter function public.create_unassigned_text_material_job(
  uuid, uuid, text, text, text, boolean
) owner to postgres;
revoke all on function public.create_unassigned_text_material_job(
  uuid, uuid, text, text, text, boolean
) from public, anon;
grant execute on function public.create_unassigned_text_material_job(
  uuid, uuid, text, text, text, boolean
) to authenticated;

create or replace function public.delete_topic_move_materials(
  p_topic_id uuid,
  p_destination_topic_id uuid default null
)
returns integer
language plpgsql
security invoker
set search_path = public
as $function$
declare
  requesting_user uuid := auth.uid();
  source_subject_id uuid;
  moved_materials integer := 0;
begin
  if requesting_user is null then
    raise exception 'Authentication is required.'
      using errcode = '42501';
  end if;

  select subject_id
  into source_subject_id
  from public.topics
  where id = p_topic_id
    and user_id = requesting_user;

  if source_subject_id is null then
    raise exception 'Topic not found.'
      using errcode = 'P0002';
  end if;

  if p_destination_topic_id is not null then
    if p_destination_topic_id = p_topic_id
      or not exists (
        select 1
        from public.topics destination
        where destination.id = p_destination_topic_id
          and destination.user_id = requesting_user
          and destination.subject_id = source_subject_id
      )
    then
      raise exception 'Choose another topic in the same subject.'
        using errcode = '23514';
    end if;
  end if;

  update public.materials
  set topic_id = p_destination_topic_id
  where topic_id = p_topic_id
    and user_id = requesting_user;
  get diagnostics moved_materials = row_count;

  update public.quiz_configs
  set topic_deleted = true
  where topic_id = p_topic_id
    and user_id = requesting_user;

  delete from public.topics
  where id = p_topic_id
    and user_id = requesting_user;

  if not found then
    raise exception 'Topic not found.'
      using errcode = 'P0002';
  end if;

  return moved_materials;
end;
$function$;

revoke all on function public.delete_topic_move_materials(uuid, uuid)
  from public, anon;
grant execute on function public.delete_topic_move_materials(uuid, uuid)
  to authenticated;

create or replace view public.subject_library_counts
with (security_invoker = true)
as
select
  subject.id as subject_id,
  subject.slug as subject_slug,
  subject.name as subject_name,
  subject.is_system,
  count(distinct topic.id)::integer as topic_count,
  count(distinct material.id)::integer as material_count,
  count(distinct material.id) filter (where material.status = 'ready')::integer
    as ready_count,
  max(material.created_at) as last_activity
from public.subjects subject
left join public.topics topic
  on topic.subject_id = subject.id
left join public.materials material
  on material.subject_id = subject.id
group by subject.id, subject.slug, subject.name, subject.is_system;

create or replace view public.subject_summary
with (security_invoker = true)
as
with attempt_scores as (
  select
    session.id as session_id,
    config.subject_id,
    session.submitted_at,
    case
      when count(question.id) = 0 then null
      else round(
        100.0 * count(question.id) filter (
          where answer.selected is not null
            and cardinality(answer.selected) = cardinality(question.correct)
            and answer.selected @> question.correct
            and question.correct @> answer.selected
        ) / count(question.id),
        1
      )
    end as score
  from public.exam_sessions session
  join public.quiz_configs config on config.id = session.config_id
  left join public.questions question
    on question.job_id = session.job_id
   and question.validation_status = 'auto-validated'
  left join public.answers answer
    on answer.session_id = session.id
   and answer.question_id = question.id
  where session.submitted_at is not null
  group by session.id, config.subject_id, session.submitted_at
),
attempt_summary as (
  select
    subject_id,
    count(*)::integer as submitted_attempt_count,
    round(avg(score), 1) as average_score,
    max(submitted_at) as last_attempt_at
  from attempt_scores
  group by subject_id
),
review_summary as (
  select subject_id, count(*)::integer as needs_review_count
  from public.subject_review_questions
  group by subject_id
),
quiz_counts as (
  select subject_id, count(*)::integer as quiz_count
  from public.quiz_configs
  group by subject_id
),
topic_counts as (
  select subject_id, count(*)::integer as topic_count
  from public.topics
  group by subject_id
),
material_counts as (
  select
    material.subject_id,
    count(*)::integer as material_count,
    count(*) filter (
      where material.status = 'ready'
    )::integer as ready_count,
    max(material.created_at) as last_material_at
  from public.materials material
  group by material.subject_id
),
topic_activity as (
  select subject_id, max(created_at) as last_topic_created_at
  from public.topics
  group by subject_id
),
config_activity as (
  select subject_id, max(created_at) as last_quiz_created_at
  from public.quiz_configs
  group by subject_id
)
select
  subject.id as subject_id,
  subject.slug as subject_slug,
  subject.name as subject_name,
  subject.is_system,
  coalesce(topic_counts.topic_count, 0) as topic_count,
  coalesce(quiz_counts.quiz_count, 0) as quiz_count,
  coalesce(attempt_summary.submitted_attempt_count, 0)
    as submitted_attempt_count,
  attempt_summary.average_score,
  coalesce(review_summary.needs_review_count, 0) as needs_review_count,
  coalesce(material_counts.material_count, 0) as material_count,
  coalesce(material_counts.ready_count, 0) as ready_count,
  greatest(
    attempt_summary.last_attempt_at,
    topic_activity.last_topic_created_at,
    material_counts.last_material_at,
    config_activity.last_quiz_created_at
  ) as last_activity
from public.subjects subject
left join topic_counts on topic_counts.subject_id = subject.id
left join quiz_counts on quiz_counts.subject_id = subject.id
left join attempt_summary on attempt_summary.subject_id = subject.id
left join review_summary on review_summary.subject_id = subject.id
left join material_counts on material_counts.subject_id = subject.id
left join topic_activity on topic_activity.subject_id = subject.id
left join config_activity on config_activity.subject_id = subject.id;

grant select on public.subject_library_counts to authenticated;
grant select on public.subject_summary to authenticated;

commit;
