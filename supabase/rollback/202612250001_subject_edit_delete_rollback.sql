begin;

drop trigger if exists subjects_enforce_custom_name on public.subjects;
drop function if exists public.enforce_custom_subject_name();
drop index if exists public.subjects_user_name_ci_uq;

alter table public.materials
  drop constraint materials_subject_id_fkey,
  add constraint materials_subject_id_fkey
    foreign key (subject_id)
    references public.subjects(id)
    on delete cascade;

alter table public.quiz_configs
  drop constraint quiz_configs_subject_id_fkey,
  add constraint quiz_configs_subject_id_fkey
    foreign key (subject_id)
    references public.subjects(id)
    on delete no action;

drop policy if exists "Users can update own subjects" on public.subjects;
create policy "Users can update own subjects"
  on public.subjects for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and not is_system);

drop policy if exists "Users can delete own subjects" on public.subjects;
create policy "Users can delete own subjects"
  on public.subjects for delete
  using ((select auth.uid()) = user_id and not is_system);

commit;
