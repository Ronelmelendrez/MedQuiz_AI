create table if not exists public.quiz_configs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid not null references public.subjects(id),
  topic_id uuid references public.topics(id) on delete set null,
  difficulty text not null check (difficulty in ('foundational', 'intermediate', 'advanced')),
  cognitive_level text not null check (
    cognitive_level in ('recall', 'application', 'analysis')
  ),
  format text not null check (
    format in ('single-best-answer', 'multiple-answer', 'mixed')
  ),
  count integer not null check (count in (10,20,30,50,100)),
  source_mode text not null check (
    source_mode in ('material-only', 'reference-assisted')
  ),
  vignettes boolean not null default false,
  explanations boolean not null default true,
  source_sections jsonb not null default '[]'::jsonb,
  name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index quiz_configs_user_id_idx
  on public.quiz_configs (user_id);

create index quiz_configs_subject_id_idx
  on public.quiz_configs (subject_id);

alter table public.quiz_configs enable row level security;

create policy "Users can read own quiz configs"
  on public.quiz_configs for select
  using ((select auth.uid()) = user_id);

create policy "Users can insert own quiz configs"
  on public.quiz_configs for insert
  with check (
    (select auth.uid()) = user_id
    and (
      topic_id is null
      or exists (
        select 1
        from public.topics topic
        where topic.id = topic_id
          and topic.user_id = (select auth.uid())
      )
    )
  );

create policy "Users can update own quiz configs"
  on public.quiz_configs for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own quiz configs"
  on public.quiz_configs for delete
  using ((select auth.uid()) = user_id);
