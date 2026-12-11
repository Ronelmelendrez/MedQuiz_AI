revoke all on function public.delete_topic_move_materials(uuid, uuid)
  from public, anon, authenticated;
drop function if exists public.delete_topic_move_materials(uuid, uuid);

drop policy if exists "Topics must stay with an accessible subject"
  on public.topics;

drop view if exists public.topic_library_counts;
drop view if exists public.subject_library_counts;

drop trigger if exists subjects_assign_slug_before_insert
  on public.subjects;
drop function if exists public.assign_subject_slug();

drop index if exists public.subjects_user_slug_uq;
drop index if exists public.subjects_system_slug_uq;

alter table public.subjects
  drop column if exists slug;

alter table public.quiz_configs
  drop column if exists topic_deleted;
