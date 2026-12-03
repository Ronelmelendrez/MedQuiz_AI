alter table public.profiles
  add column if not exists role text not null default 'user'
  check (role in ('user', 'admin'));

alter table public.question_reports
  add column if not exists status text not null default 'open'
  check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  add column if not exists updated_at timestamptz not null default now();

create or replace function public.is_current_user_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

revoke execute on function public.is_current_user_admin() from public, anon;
grant execute on function public.is_current_user_admin() to authenticated;

create or replace function public.prevent_profile_role_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' and new.role <> 'user' then
      raise exception 'Profile roles are managed by trusted administrators.'
        using errcode = '42501';
    end if;

    if tg_op = 'UPDATE' and new.role is distinct from old.role then
      raise exception 'Profile roles are managed by trusted administrators.'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_prevent_role_changes on public.profiles;
create trigger profiles_prevent_role_changes
  before insert or update on public.profiles
  for each row execute function public.prevent_profile_role_changes();

drop policy if exists "Users can create own question reports"
  on public.question_reports;
create policy "Users can create own question reports"
  on public.question_reports for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.questions question
      join public.generation_jobs job on job.id = question.job_id
      where question.id = question_reports.question_id
        and job.user_id = (select auth.uid())
    )
  );

drop policy if exists "Users can update questions from own jobs"
  on public.questions;

create policy "Admins can read all question reports"
  on public.question_reports for select to authenticated
  using ((select public.is_current_user_admin()));

create policy "Admins can update question reports"
  on public.question_reports for update to authenticated
  using ((select public.is_current_user_admin()))
  with check ((select public.is_current_user_admin()));

create policy "Admins can read all questions"
  on public.questions for select to authenticated
  using ((select public.is_current_user_admin()));

create policy "Admins can update question validation status"
  on public.questions for update to authenticated
  using ((select public.is_current_user_admin()))
  with check ((select public.is_current_user_admin()));

revoke insert, update on public.question_reports from authenticated;
grant insert (question_id, user_id, reason, details)
  on public.question_reports to authenticated;
grant update (status, updated_at)
  on public.question_reports to authenticated;

revoke update on public.questions from authenticated;
grant update (validation_status) on public.questions to authenticated;

create or replace function public.mark_question_reported()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.questions
  set validation_status = 'reported'
  where id = new.question_id;
  return new;
end;
$$;

create trigger question_reports_mark_question_reported
  after insert on public.question_reports
  for each row execute function public.mark_question_reported();

create or replace function public.admin_update_question_report(
  p_report_id uuid,
  p_status text
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  target_question_id uuid;
  has_active_reports boolean;
  has_resolved_reports boolean;
begin
  if not (select public.is_current_user_admin()) then
    raise exception 'Administrator access is required.'
      using errcode = '42501';
  end if;

  if p_status is null
    or p_status not in ('open', 'reviewing', 'resolved', 'dismissed') then
    raise exception 'Invalid report status.'
      using errcode = '22023';
  end if;

  select question_id into target_question_id
  from public.question_reports
  where id = p_report_id;

  if target_question_id is null then
    raise exception 'Question report not found.'
      using errcode = 'P0002';
  end if;

  perform 1
  from public.questions
  where id = target_question_id
  for update;

  if not found then
    raise exception 'Reported question not found.'
      using errcode = 'P0002';
  end if;

  update public.question_reports
  set status = p_status, updated_at = now()
  where id = p_report_id
  returning question_id into target_question_id;

  if target_question_id is null then
    raise exception 'Question report not found.'
      using errcode = 'P0002';
  end if;

  select
    coalesce(bool_or(status in ('open', 'reviewing')), false),
    coalesce(bool_or(status = 'resolved'), false)
  into has_active_reports, has_resolved_reports
  from public.question_reports
  where question_id = target_question_id;

  update public.questions
  set validation_status = case
    when has_active_reports then 'reported'
    when has_resolved_reports then 'rejected'
    else 'auto-validated'
  end
  where id = target_question_id;

  if not found then
    raise exception 'Reported question not found.'
      using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.admin_update_question_report(uuid, text)
  from public, anon;
grant execute on function public.admin_update_question_report(uuid, text)
  to authenticated;
