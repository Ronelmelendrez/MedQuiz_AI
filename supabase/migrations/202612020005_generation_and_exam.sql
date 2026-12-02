create extension if not exists vector;

create table if not exists public.material_chunks (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references public.materials(id) on delete cascade,
  page integer,
  content text not null,
  embedding vector(1536),
  created_at timestamptz not null default now()
);

create index material_chunks_material_id_idx
  on public.material_chunks(material_id);

alter table public.material_chunks enable row level security;

create policy "Users can read own material chunks"
  on public.material_chunks for select
  using (
    exists (
      select 1
      from public.materials material
      where material.id = material_id
        and material.user_id = (select auth.uid())
    )
  );

create policy "Users can insert own material chunks"
  on public.material_chunks for insert
  with check (
    exists (
      select 1
      from public.materials material
      where material.id = material_id
        and material.user_id = (select auth.uid())
    )
  );

create policy "Users can delete own material chunks"
  on public.material_chunks for delete
  using (
    exists (
      select 1
      from public.materials material
      where material.id = material_id
        and material.user_id = (select auth.uid())
    )
  );

create table if not exists public.generation_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  config_id uuid not null references public.quiz_configs(id) on delete cascade,
  status text not null default 'queued'
    check (status in ('queued', 'running', 'completed', 'failed', 'cancelled')),
  stage text not null default 'Preparing',
  produced integer not null default 0,
  validated integer not null default 0,
  error text,
  prompt_version text,
  model text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index generation_jobs_user_id_idx
  on public.generation_jobs(user_id);

create index generation_jobs_config_id_idx
  on public.generation_jobs(config_id);

alter table public.generation_jobs enable row level security;

create policy "Users can read own generation jobs"
  on public.generation_jobs for select
  using ((select auth.uid()) = user_id);

create policy "Users can insert own generation jobs"
  on public.generation_jobs for insert
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.quiz_configs config
      where config.id = config_id
        and config.user_id = (select auth.uid())
    )
  );

create policy "Users can update own generation jobs"
  on public.generation_jobs for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.generation_jobs(id) on delete cascade,
  type text not null
    check (type in ('anatomy', 'mechanism', 'disease', 'pharmacology', 'clinical-vignette')),
  stem text not null,
  choices jsonb not null,
  correct text not null,
  explanation text not null,
  distractor_notes jsonb not null default '{}'::jsonb,
  subject text,
  topic text,
  difficulty text,
  cognitive_level text,
  source_chunk_ids jsonb not null default '[]'::jsonb,
  source_mode text not null default 'material-only',
  validation_status text not null default 'unvalidated'
    check (validation_status in ('unvalidated', 'auto-validated', 'reported', 'rejected')),
  prompt_version text,
  model text,
  created_at timestamptz not null default now()
);

create index questions_job_id_idx
  on public.questions(job_id);

alter table public.questions enable row level security;

create policy "Users can read questions from own jobs"
  on public.questions for select
  using (
    exists (
      select 1
      from public.generation_jobs job
      where job.id = job_id
        and job.user_id = (select auth.uid())
    )
  );

create policy "Users can insert questions for own jobs"
  on public.questions for insert
  with check (
    exists (
      select 1
      from public.generation_jobs job
      where job.id = job_id
        and job.user_id = (select auth.uid())
    )
  );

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

create table if not exists public.exam_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  config_id uuid not null references public.quiz_configs(id) on delete cascade,
  job_id uuid references public.generation_jobs(id) on delete set null,
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  time_limit integer,
  created_at timestamptz not null default now()
);

create index exam_sessions_user_id_idx
  on public.exam_sessions(user_id);

alter table public.exam_sessions enable row level security;

create policy "Users can manage own exam sessions"
  on public.exam_sessions for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create table if not exists public.answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.exam_sessions(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  selected text,
  flagged boolean not null default false,
  time_spent integer not null default 0,
  updated_at timestamptz not null default now(),
  unique (session_id, question_id)
);

alter table public.answers enable row level security;

create policy "Users can manage answers in own sessions"
  on public.answers for all
  using (
    exists (
      select 1
      from public.exam_sessions session
      where session.id = session_id
        and session.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.exam_sessions session
      where session.id = session_id
        and session.user_id = (select auth.uid())
    )
  );

create table if not exists public.question_reports (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reason text not null,
  details text,
  created_at timestamptz not null default now()
);

create index question_reports_question_id_idx
  on public.question_reports(question_id);

alter table public.question_reports enable row level security;

create policy "Users can read own question reports"
  on public.question_reports for select
  using ((select auth.uid()) = user_id);

create policy "Users can create own question reports"
  on public.question_reports for insert
  with check ((select auth.uid()) = user_id);
