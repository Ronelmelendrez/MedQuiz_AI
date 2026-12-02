create table if not exists public.material_outlines (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references public.materials(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  items jsonb not null default '[]'::jsonb,
  status text not null default 'draft'
    check (status in ('draft', 'generated', 'confirmed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (material_id)
);

create index material_outlines_user_id_idx
  on public.material_outlines (user_id);

alter table public.material_outlines enable row level security;

create policy "Users can read own material outlines"
  on public.material_outlines for select
  using ((select auth.uid()) = user_id);

create policy "Users can insert own material outlines"
  on public.material_outlines for insert
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.materials material
      where material.id = material_id
        and material.user_id = (select auth.uid())
    )
  );

create policy "Users can update own material outlines"
  on public.material_outlines for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own material outlines"
  on public.material_outlines for delete
  using ((select auth.uid()) = user_id);
