create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  school_year text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can read own profile"
  on public.profiles for select
  using ((select auth.uid()) = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check ((select auth.uid()) = id);

create policy "Users can update own profile"
  on public.profiles for update
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_system boolean not null default false,
  user_id uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint subjects_owner_check check (
    (is_system and user_id is null) or (not is_system and user_id is not null)
  )
);

create unique index subjects_system_name_uq
  on public.subjects (lower(name))
  where is_system;

create index subjects_user_id_idx
  on public.subjects (user_id)
  where user_id is not null;

alter table public.subjects enable row level security;

create policy "Authenticated users can read system subjects"
  on public.subjects for select
  using ((select auth.uid()) is not null and is_system);

create policy "Users can read own subjects"
  on public.subjects for select
  using ((select auth.uid()) = user_id);

create policy "Users can insert own subjects"
  on public.subjects for insert
  with check ((select auth.uid()) = user_id and not is_system);

create policy "Users can update own subjects"
  on public.subjects for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and not is_system);

create policy "Users can delete own subjects"
  on public.subjects for delete
  using ((select auth.uid()) = user_id and not is_system);

create table if not exists public.topics (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  name text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index topics_subject_id_idx
  on public.topics (subject_id);

create index topics_user_id_idx
  on public.topics (user_id);

create unique index topics_user_subject_name_uq
  on public.topics (user_id, subject_id, lower(name));

alter table public.topics enable row level security;

create policy "Users can read own topics"
  on public.topics for select
  using ((select auth.uid()) = user_id);

create policy "Users can insert own topics"
  on public.topics for insert
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.subjects subject
      where subject.id = subject_id
        and (subject.is_system or subject.user_id = (select auth.uid()))
    )
  );

create policy "Users can update own topics"
  on public.topics for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own topics"
  on public.topics for delete
  using ((select auth.uid()) = user_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id)
  values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

insert into public.subjects (name, is_system, user_id)
values
  ('Anatomy', true, null),
  ('Physiology', true, null),
  ('Biochemistry', true, null),
  ('Pathology', true, null),
  ('Pharmacology', true, null),
  ('Microbiology', true, null),
  ('Immunology', true, null),
  ('Internal Medicine', true, null),
  ('Surgery', true, null),
  ('Pediatrics', true, null),
  ('Obstetrics and Gynecology', true, null),
  ('Neurology', true, null)
on conflict do nothing;
