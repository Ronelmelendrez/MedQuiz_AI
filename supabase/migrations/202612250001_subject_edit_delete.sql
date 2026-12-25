begin;

do $$
begin
  if exists (
    select 1
    from public.subjects
    where not is_system
    group by user_id, lower(btrim(name))
    having count(*) > 1
  ) then
    raise exception using
      errcode = '23514',
      message = 'Duplicate custom subject names must be resolved before applying subject edit/delete.';
  end if;

  if exists (
    select 1
    from public.subjects custom_subject
    join public.subjects system_subject
      on lower(btrim(system_subject.name)) = lower(btrim(custom_subject.name))
     and system_subject.is_system
    where not custom_subject.is_system
  ) then
    raise exception using
      errcode = '23514',
      message = 'Custom subject names matching predefined subjects must be resolved before applying subject edit/delete.';
  end if;
end;
$$;

alter table public.materials
  drop constraint materials_subject_id_fkey,
  add constraint materials_subject_id_fkey
    foreign key (subject_id)
    references public.subjects(id)
    on delete restrict;

alter table public.quiz_configs
  drop constraint quiz_configs_subject_id_fkey,
  add constraint quiz_configs_subject_id_fkey
    foreign key (subject_id)
    references public.subjects(id)
    on delete restrict;

create unique index subjects_user_name_ci_uq
  on public.subjects (user_id, lower(btrim(name)))
  where not is_system;

create or replace function public.enforce_custom_subject_name()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.is_system then
    return new;
  end if;

  new.name := btrim(new.name);
  if new.name = '' or char_length(new.name) > 60 then
    raise exception using
      errcode = '23514',
      constraint = 'subjects_custom_name_length_guard',
      message = 'Subject names must be between 1 and 60 characters.';
  end if;

  if exists (
    select 1
    from public.subjects system_subject
    where system_subject.is_system
      and lower(btrim(system_subject.name)) = lower(new.name)
      and system_subject.id <> new.id
  ) then
    raise exception using
      errcode = '23505',
      constraint = 'subjects_system_name_collision',
      message = 'Subject name is already in use.';
  end if;

  return new;
end;
$$;

alter function public.enforce_custom_subject_name() owner to postgres;
revoke all on function public.enforce_custom_subject_name()
  from public, anon, authenticated;

create trigger subjects_enforce_custom_name
  before insert or update of name on public.subjects
  for each row execute function public.enforce_custom_subject_name();

drop policy if exists "Users can update own subjects" on public.subjects;
create policy "Users can update own subjects"
  on public.subjects for update
  using (
    (select auth.uid()) = user_id
    and not is_system
  )
  with check (
    (select auth.uid()) = user_id
    and not is_system
  );

drop policy if exists "Users can delete own subjects" on public.subjects;
create policy "Users can delete own subjects"
  on public.subjects for delete
  using (
    (select auth.uid()) = user_id
    and not is_system
  );

commit;
