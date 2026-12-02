create table if not exists public.materials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  topic_id uuid not null references public.topics(id) on delete cascade,
  file_name text not null,
  content_type text not null,
  byte_size bigint not null check (byte_size > 0 and byte_size <= 52428800),
  storage_path text not null,
  status text not null default 'uploaded'
    check (status in ('uploaded', 'parsing', 'ready', 'failed')),
  page_count integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index materials_user_id_idx
  on public.materials (user_id);

create index materials_topic_id_idx
  on public.materials (topic_id);

alter table public.materials enable row level security;

create policy "Users can read own materials"
  on public.materials for select
  using ((select auth.uid()) = user_id);

create policy "Users can insert own materials"
  on public.materials for insert
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.topics topic
      where topic.id = topic_id
        and topic.user_id = (select auth.uid())
    )
  );

create policy "Users can update own materials"
  on public.materials for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own materials"
  on public.materials for delete
  using ((select auth.uid()) = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'medquiz-materials',
  'medquiz-materials',
  false,
  52428800,
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Users can upload own material files"
  on storage.objects for insert
  with check (
    bucket_id = 'medquiz-materials'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can read own material files"
  on storage.objects for select
  using (
    bucket_id = 'medquiz-materials'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can update own material files"
  on storage.objects for update
  using (
    bucket_id = 'medquiz-materials'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'medquiz-materials'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can delete own material files"
  on storage.objects for delete
  using (
    bucket_id = 'medquiz-materials'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
