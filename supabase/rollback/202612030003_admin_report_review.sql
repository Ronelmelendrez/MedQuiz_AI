begin;

drop trigger if exists question_reports_mark_question_reported
  on public.question_reports;
drop function if exists public.mark_question_reported();

drop trigger if exists profiles_prevent_role_changes on public.profiles;
drop function if exists public.prevent_profile_role_changes();

drop policy if exists "Admins can update question reports"
  on public.question_reports;
drop policy if exists "Admins can read all question reports"
  on public.question_reports;
drop policy if exists "Admins can read all questions"
  on public.questions;
drop policy if exists "Admins can update question validation status"
  on public.questions;

drop function if exists public.admin_update_question_report(uuid, text);
drop function if exists public.is_current_user_admin();

drop policy if exists "Users can create own question reports"
  on public.question_reports;
create policy "Users can create own question reports"
  on public.question_reports for insert
  with check ((select auth.uid()) = user_id);

create policy "Users can update questions from own jobs"
  on public.questions for update
  using (
    exists (
      select 1
      from public.generation_jobs job
      where job.id = job_id
        and job.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.generation_jobs job
      where job.id = job_id
        and job.user_id = (select auth.uid())
    )
  );

revoke insert (question_id, user_id, reason, details),
  update (status, updated_at)
  on public.question_reports from authenticated;
revoke update (validation_status)
  on public.questions from authenticated;

grant insert, update on public.question_reports to authenticated;
grant update on public.questions to authenticated;

alter table public.question_reports
  drop column if exists status,
  drop column if exists updated_at;
alter table public.profiles drop column if exists role;

commit;
