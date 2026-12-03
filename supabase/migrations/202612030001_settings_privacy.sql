alter table public.profiles
  add column if not exists preferences jsonb not null
  default '{"default_source_mode":"material-only"}'::jsonb;

alter table public.questions
  add column if not exists is_source_deleted boolean not null default false;

create table if not exists public.privacy_deletion_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  scope text not null
    check (scope in ('material', 'study_data', 'account')),
  target_material_id uuid,
  status text not null default 'queued'
    check (status in ('queued', 'running', 'failed', 'completed')),
  stage text not null default 'delete_storage'
    check (
      stage in (
        'delete_storage',
        'redact_material_questions',
        'delete_material',
        'delete_configs',
        'delete_materials',
        'delete_topics',
        'delete_subjects',
        'reset_profile',
        'delete_account',
        'completed'
      )
    ),
  storage_paths text[] not null default '{}',
  file_cursor integer not null default 0 check (file_cursor >= 0),
  total_files integer not null default 0 check (total_files >= 0),
  files_deleted integer not null default 0 check (files_deleted >= 0),
  affected_question_count integer not null default 0
    check (affected_question_count >= 0),
  summary jsonb not null default '{}'::jsonb,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (
      scope = 'material'
      and (
        target_material_id is not null
        or (status = 'completed' and target_material_id is null)
      )
    )
    or (scope <> 'material' and target_material_id is null)
  )
);

create index if not exists privacy_deletion_jobs_user_created_idx
  on public.privacy_deletion_jobs(user_id, created_at desc);

alter table public.privacy_deletion_jobs enable row level security;

create policy "Users can read own privacy deletion jobs"
  on public.privacy_deletion_jobs for select
  using ((select auth.uid()) = user_id);

create policy "Users can create own privacy deletion jobs"
  on public.privacy_deletion_jobs for insert
  with check ((select auth.uid()) = user_id);

create policy "Users can update own privacy deletion jobs"
  on public.privacy_deletion_jobs for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update on public.privacy_deletion_jobs to authenticated;

create or replace function public.remove_deleted_user_privacy_jobs()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  delete from public.privacy_deletion_jobs
  where user_id = old.id;
  return old;
end;
$$;

drop trigger if exists remove_privacy_jobs_after_user_delete on auth.users;
create trigger remove_privacy_jobs_after_user_delete
  after delete on auth.users
  for each row execute function public.remove_deleted_user_privacy_jobs();

create or replace function public.redact_material_derived_questions(
  p_material_id uuid
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  requesting_user uuid := auth.uid();
  affected_question_ids uuid[];
  affected_count integer;
begin
  if requesting_user is null then
    raise exception 'Authentication is required.';
  end if;

  if not exists (
    select 1
    from public.materials material
    where material.id = p_material_id
      and material.user_id = requesting_user
  ) then
    raise exception 'Material not found.';
  end if;

  select coalesce(array_agg(question.id), array[]::uuid[])
  into affected_question_ids
  from public.questions question
  join public.generation_jobs job
    on job.id = question.job_id
   and job.user_id = requesting_user
  where not question.is_source_deleted
    and exists (
      select 1
      from public.material_chunks chunk
      where chunk.material_id = p_material_id
        and question.source_chunk_ids @> jsonb_build_array(chunk.id::text)
    );

  if cardinality(affected_question_ids) = 0 then
    update public.quiz_configs config
    set source_sections = coalesce(
      (
        select jsonb_agg(section.value)
        from jsonb_array_elements(config.source_sections) as section(value)
        where section.value->>'materialId' is distinct from p_material_id::text
          and section.value->>'material_id' is distinct from p_material_id::text
      ),
      '[]'::jsonb
    )
    where config.user_id = requesting_user;
    return 0;
  end if;

  update public.quiz_configs config
  set source_sections = coalesce(
    (
      select jsonb_agg(section.value)
      from jsonb_array_elements(config.source_sections) as section(value)
      where section.value->>'materialId' is distinct from p_material_id::text
        and section.value->>'material_id' is distinct from p_material_id::text
    ),
    '[]'::jsonb
  )
  where config.user_id = requesting_user;

  delete from public.question_reports
  where question_id = any(affected_question_ids);

  update public.questions
  set
    is_source_deleted = true,
    stem = '',
    choices = '[]'::jsonb,
    explanation = '',
    distractor_notes = '{}'::jsonb,
    source_chunk_ids = '[]'::jsonb,
    source_document = null,
    source_page = null
  where id = any(affected_question_ids)
    and not is_source_deleted;

  get diagnostics affected_count = row_count;
  return affected_count;
end;
$$;

revoke all on function public.redact_material_derived_questions(uuid)
  from public, anon;
grant execute on function public.redact_material_derived_questions(uuid)
  to authenticated;
