alter table public.subjects
  add column if not exists slug text;

do $$
declare
  subject_row record;
  base_slug text;
  candidate_slug text;
  suffix integer;
begin
  for subject_row in
    select id, name, is_system, user_id
    from public.subjects
    where slug is null
    order by is_system desc, user_id, id
  loop
    base_slug := trim(both '-' from regexp_replace(
      lower(trim(subject_row.name)),
      '[^a-z0-9]+',
      '-',
      'g'
    ));
    if base_slug = '' then
      base_slug := 'subject';
    end if;

    candidate_slug := base_slug;
    suffix := 2;
    while exists (
      select 1
      from public.subjects existing
      where existing.slug = candidate_slug
        and existing.id <> subject_row.id
        and (
          existing.is_system
          or subject_row.is_system
          or existing.user_id = subject_row.user_id
        )
    )
    loop
      candidate_slug := base_slug || '-' || suffix::text;
      suffix := suffix + 1;
    end loop;

    update public.subjects
    set slug = candidate_slug
    where id = subject_row.id;
  end loop;
end;
$$;

alter table public.subjects
  alter column slug set not null;

alter table public.quiz_configs
  add column if not exists topic_deleted boolean not null default false;

create unique index if not exists subjects_system_slug_uq
  on public.subjects (slug)
  where is_system;

create unique index if not exists subjects_user_slug_uq
  on public.subjects (user_id, slug)
  where not is_system;

create or replace function public.assign_subject_slug()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  base_slug text;
  candidate_slug text;
  suffix integer := 2;
begin
  base_slug := trim(both '-' from regexp_replace(
    lower(trim(new.name)),
    '[^a-z0-9]+',
    '-',
    'g'
  ));
  if base_slug = '' then
    base_slug := 'subject';
  end if;

  candidate_slug := coalesce(nullif(trim(new.slug), ''), base_slug);
  while exists (
    select 1
    from public.subjects existing
    where existing.slug = candidate_slug
      and (
        existing.is_system
        or new.is_system
        or existing.user_id = new.user_id
      )
  )
  loop
    candidate_slug := base_slug || '-' || suffix::text;
    suffix := suffix + 1;
  end loop;

  new.slug := candidate_slug;
  return new;
end;
$$;

drop trigger if exists subjects_assign_slug_before_insert on public.subjects;

create trigger subjects_assign_slug_before_insert
  before insert on public.subjects
  for each row execute function public.assign_subject_slug();

create or replace view public.subject_library_counts
with (security_invoker = true)
as
select
  subject.id as subject_id,
  subject.slug as subject_slug,
  subject.name as subject_name,
  subject.is_system,
  count(distinct topic.id)::integer as topic_count,
  count(material.id)::integer as material_count,
  count(material.id) filter (where material.status = 'ready')::integer
    as ready_count,
  max(material.created_at) as last_activity
from public.subjects subject
left join public.topics topic
  on topic.subject_id = subject.id
left join public.materials material
  on material.topic_id = topic.id
group by subject.id, subject.slug, subject.name, subject.is_system;

create or replace view public.topic_library_counts
with (security_invoker = true)
as
select
  topic.id as topic_id,
  topic.subject_id,
  topic.name as topic_name,
  count(material.id)::integer as material_count,
  count(material.id) filter (where material.status = 'ready')::integer
    as ready_count,
  count(material.id) filter (
    where material.status in ('uploaded', 'parsing')
  )::integer as processing_count,
  max(material.created_at) as last_activity,
  (
    select max(job.created_at)
    from public.quiz_configs config
    join public.generation_jobs job
      on job.config_id = config.id
    where config.topic_id = topic.id
      and config.user_id = topic.user_id
      and job.status = 'completed'
  ) as last_quiz_at
from public.topics topic
left join public.materials material
  on material.topic_id = topic.id
group by topic.id, topic.subject_id, topic.name;

grant select on public.subject_library_counts to authenticated;
grant select on public.topic_library_counts to authenticated;

drop policy if exists "Topics must stay with an accessible subject" on public.topics;

create policy "Topics must stay with an accessible subject"
  on public.topics as restrictive for update
  using (true)
  with check (
    exists (
      select 1
      from public.subjects subject
      where subject.id = subject_id
        and (subject.is_system or subject.user_id = (select auth.uid()))
    )
  );

create or replace function public.delete_topic_move_materials(
  p_topic_id uuid,
  p_destination_topic_id uuid default null
)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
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

  if p_destination_topic_id is null then
    if exists (
      select 1
      from public.materials
      where topic_id = p_topic_id
        and user_id = requesting_user
    ) then
      raise exception 'Choose another topic before deleting this topic.'
        using errcode = '23514';
    end if;
  else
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

    update public.materials
    set topic_id = p_destination_topic_id
    where topic_id = p_topic_id
      and user_id = requesting_user;
    get diagnostics moved_materials = row_count;
  end if;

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
$$;

revoke all on function public.delete_topic_move_materials(uuid, uuid)
  from public, anon;
grant execute on function public.delete_topic_move_materials(uuid, uuid)
  to authenticated;
