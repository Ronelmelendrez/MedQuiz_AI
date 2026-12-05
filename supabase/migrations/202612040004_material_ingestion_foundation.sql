begin;

alter table public.materials
  add column if not exists review_status text not null default 'pending'
    check (review_status in ('pending', 'needs_correction', 'approved')),
  add column if not exists reviewed_at timestamptz,
  add column if not exists reviewed_by uuid references auth.users(id) on delete set null,
  add column if not exists active_chunk_set_id uuid;

create table if not exists public.material_ingestion_jobs (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references public.materials(id) on delete cascade,
  idempotency_key text not null check (length(btrim(idempotency_key)) > 0),
  origin text not null default 'upload'
    check (origin in ('upload', 'legacy_backfill')),
  status text not null default 'queued'
    check (status in ('queued', 'processing', 'completed', 'failed', 'cancelled')),
  stage text not null default 'queued',
  attempt_count integer not null default 0 check (attempt_count >= 0),
  max_attempts integer not null default 3 check (max_attempts > 0),
  requires_reprocessing boolean not null default false,
  lease_expires_at timestamptz,
  heartbeat_at timestamptz,
  error_code text,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  unique (material_id, id),
  unique (material_id, idempotency_key)
);

create index if not exists material_ingestion_jobs_material_created_idx
  on public.material_ingestion_jobs (material_id, created_at desc);

create index if not exists material_ingestion_jobs_recovery_idx
  on public.material_ingestion_jobs (status, lease_expires_at)
  where status in ('queued', 'processing');

create table if not exists public.material_pages (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null,
  ingestion_job_id uuid not null,
  source_index integer not null check (source_index > 0),
  page_number integer,
  extraction_status text not null default 'pending'
    check (extraction_status in ('pending', 'processing', 'completed', 'failed', 'missing')),
  extraction_method text
    check (extraction_method in ('pdf_text', 'ocr', 'docx_text', 'pptx_text')),
  original_text text,
  corrected_text text,
  confidence numeric(5, 4)
    check (confidence is null or (confidence >= 0 and confidence <= 1)),
  review_status text not null default 'pending'
    check (review_status in ('pending', 'needs_correction', 'approved')),
  error_code text,
  error_message text,
  extracted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (material_id, id),
  unique (ingestion_job_id, source_index),
  foreign key (material_id, ingestion_job_id)
    references public.material_ingestion_jobs (material_id, id)
    on delete cascade,
  check (
    extraction_status <> 'completed'
    or (original_text is not null and extraction_method is not null)
  ),
  check (
    review_status <> 'approved'
    or extraction_status = 'completed'
  )
);

create unique index if not exists material_pages_job_page_uq
  on public.material_pages (ingestion_job_id, page_number)
  where page_number is not null;

create index if not exists material_pages_material_review_idx
  on public.material_pages (material_id, review_status, source_index);

create table if not exists public.material_chunk_sets (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null,
  ingestion_job_id uuid not null,
  status text not null default 'staging'
    check (status in ('staging', 'active', 'obsolete')),
  created_at timestamptz not null default now(),
  activated_at timestamptz,
  obsolete_at timestamptz,
  unique (material_id, id),
  unique (material_id, ingestion_job_id),
  foreign key (material_id, ingestion_job_id)
    references public.material_ingestion_jobs (material_id, id)
    on delete cascade
);

create unique index if not exists material_chunk_sets_one_active_per_material_uq
  on public.material_chunk_sets (material_id)
  where status = 'active';

create index if not exists material_chunk_sets_job_idx
  on public.material_chunk_sets (ingestion_job_id);

alter table public.materials
  add constraint materials_active_chunk_set_fk
  foreign key (active_chunk_set_id)
  references public.material_chunk_sets (id)
  on delete set null;

alter table public.materials
  add constraint materials_approved_requires_active_chunk_set
  check (
    review_status <> 'approved'
    or (status = 'ready' and active_chunk_set_id is not null)
  );

alter table public.material_chunks
  add column if not exists chunk_set_id uuid,
  add column if not exists material_page_id uuid;

alter table public.material_chunks
  add constraint material_chunks_chunk_set_fk
  foreign key (material_id, chunk_set_id)
  references public.material_chunk_sets (material_id, id)
  on delete cascade;

alter table public.material_chunks
  add constraint material_chunks_material_page_fk
  foreign key (material_page_id)
  references public.material_pages (id)
  on delete set null;

drop index if exists public.material_chunks_material_chunk_index_uq;

create unique index if not exists material_chunks_chunk_set_index_uq
  on public.material_chunks (chunk_set_id, chunk_index)
  where chunk_set_id is not null;

create unique index if not exists material_chunks_legacy_index_uq
  on public.material_chunks (material_id, chunk_index)
  where chunk_set_id is null;

create index if not exists material_chunks_page_id_idx
  on public.material_chunks (material_page_id)
  where material_page_id is not null;

insert into public.material_ingestion_jobs (
  material_id,
  idempotency_key,
  origin,
  status,
  stage,
  requires_reprocessing,
  error_code,
  error_message,
  started_at,
  finished_at
)
select
  material.id,
  'legacy-backfill:' || material.id::text,
  'legacy_backfill',
  'completed',
  'legacy_backfill',
  true,
  'legacy_page_records_missing',
  'Page-level extraction and review data were not recorded. Reprocess this material before reuse.',
  material.created_at,
  now()
from public.materials as material
where material.status = 'ready'
on conflict (material_id, idempotency_key) do nothing;

with legacy_page_numbers as (
  select
    job.id as ingestion_job_id,
    job.material_id,
    generated.page_number
  from public.material_ingestion_jobs as job
  join public.materials as material
    on material.id = job.material_id
  cross join lateral generate_series(
    1,
    case
      when material.page_count > 0 then material.page_count
      else 0
    end
  ) as generated(page_number)
  where job.origin = 'legacy_backfill'

  union

  select
    job.id,
    job.material_id,
    chunk.page
  from public.material_ingestion_jobs as job
  join public.material_chunks as chunk
    on chunk.material_id = job.material_id
  where job.origin = 'legacy_backfill'

  union

  select
    job.id,
    job.material_id,
    null::integer
  from public.material_ingestion_jobs as job
  where job.origin = 'legacy_backfill'
    and (
      not exists (
        select 1
        from public.material_chunks as chunk
        where chunk.material_id = job.material_id
          and chunk.page is not null
      )
      or exists (
        select 1
        from public.material_chunks as chunk
        where chunk.material_id = job.material_id
          and chunk.page is null
      )
    )
),
positioned_pages as (
  select
    ingestion_job_id,
    material_id,
    page_number,
    row_number() over (
      partition by ingestion_job_id
      order by page_number nulls last
    )::integer as source_index
  from legacy_page_numbers
)
insert into public.material_pages (
  material_id,
  ingestion_job_id,
  source_index,
  page_number,
  extraction_status,
  review_status,
  error_code,
  error_message
)
select
  material_id,
  ingestion_job_id,
  source_index,
  page_number,
  'missing',
  'pending',
  'legacy_source_text_missing',
  'This placeholder preserves the known source position; reprocess the original file to capture page text.'
from positioned_pages
on conflict (ingestion_job_id, source_index) do nothing;

insert into public.material_chunk_sets (
  material_id,
  ingestion_job_id,
  status,
  activated_at
)
select
  job.material_id,
  job.id,
  'active',
  now()
from public.material_ingestion_jobs as job
where job.origin = 'legacy_backfill'
  and exists (
    select 1
    from public.material_chunks as chunk
    where chunk.material_id = job.material_id
  )
on conflict (material_id, ingestion_job_id) do nothing;

update public.material_chunks as chunk
set
  chunk_set_id = chunk_set.id,
  material_page_id = (
    select page.id
    from public.material_pages as page
    where page.ingestion_job_id = job.id
      and page.page_number is not distinct from chunk.page
  )
from public.material_chunk_sets as chunk_set
join public.material_ingestion_jobs as job
  on job.id = chunk_set.ingestion_job_id
 and job.material_id = chunk_set.material_id
where chunk.material_id = chunk_set.material_id
  and chunk_set.ingestion_job_id = job.id
  and job.origin = 'legacy_backfill'
  and chunk_set.status = 'active';

update public.materials as material
set active_chunk_set_id = chunk_set.id
from public.material_chunk_sets as chunk_set
where chunk_set.material_id = material.id
  and chunk_set.status = 'active'
  and exists (
    select 1
    from public.material_ingestion_jobs as job
    where job.id = chunk_set.ingestion_job_id
      and job.origin = 'legacy_backfill'
  );

create or replace function public.update_material_chunk_sections(
  p_material_id uuid,
  p_assignments jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  requesting_user uuid := auth.uid();
  selected_chunk_set_id uuid;
begin
  if requesting_user is null then
    raise exception 'Authentication is required.';
  end if;

  select material.active_chunk_set_id
  into selected_chunk_set_id
  from public.materials as material
  where material.id = p_material_id
    and material.user_id = requesting_user;

  if not found then
    raise exception 'Material not found or access denied.';
  end if;

  if jsonb_typeof(p_assignments) is distinct from 'array' then
    raise exception 'Section assignments must be a JSON array.';
  end if;

  update public.material_chunks
  set section_id = null
  where material_id = p_material_id
    and chunk_set_id is not distinct from selected_chunk_set_id;

  update public.material_chunks as chunk
  set section_id = assignment.section_id
  from jsonb_to_recordset(p_assignments)
    as assignment(id uuid, section_id uuid)
  where chunk.id = assignment.id
    and chunk.material_id = p_material_id
    and chunk.chunk_set_id is not distinct from selected_chunk_set_id;
end;
$function$;

alter function public.update_material_chunk_sections(uuid, jsonb)
  owner to postgres;

revoke all on function public.update_material_chunk_sections(uuid, jsonb)
  from public, anon;
grant execute on function public.update_material_chunk_sections(uuid, jsonb)
  to authenticated;

create or replace function public.set_material_review_status(
  p_material_id uuid,
  p_review_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  requesting_user uuid := auth.uid();
begin
  if requesting_user is null then
    raise exception 'Authentication is required.';
  end if;

  if p_review_status not in ('pending', 'needs_correction') then
    raise exception 'Only pending or needs-correction review states can be set directly.';
  end if;

  update public.materials
  set
    review_status = p_review_status,
    reviewed_at = case
      when p_review_status = 'needs_correction' then now()
      else null
    end,
    reviewed_by = case
      when p_review_status = 'needs_correction' then requesting_user
      else null
    end,
    updated_at = now()
  where id = p_material_id
    and user_id = requesting_user;

  if not found then
    raise exception 'Material not found.';
  end if;
end;
$function$;

alter function public.set_material_review_status(uuid, text)
  owner to postgres;

revoke all on function public.set_material_review_status(uuid, text)
  from public, anon;
grant execute on function public.set_material_review_status(uuid, text)
  to authenticated;

create or replace function public.guard_material_review_state()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if current_user <> 'postgres'
    and (
      new.review_status is distinct from old.review_status
      or new.active_chunk_set_id is distinct from old.active_chunk_set_id
      or new.reviewed_at is distinct from old.reviewed_at
      or new.reviewed_by is distinct from old.reviewed_by
    )
  then
    raise exception 'Material review state can only be changed through the approval workflow.';
  end if;

  return new;
end;
$function$;

create trigger materials_guard_review_state
before update on public.materials
for each row
execute function public.guard_material_review_state();

create or replace function public.guard_material_page_source()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if tg_op = 'UPDATE'
    and old.extraction_status = 'completed'
    and (
      new.original_text is distinct from old.original_text
      or new.extraction_method is distinct from old.extraction_method
      or new.confidence is distinct from old.confidence
    )
  then
    raise exception 'Completed page source text and extraction metadata are immutable; create a new ingestion job.';
  end if;

  return new;
end;
$function$;

create trigger material_pages_guard_source
before update on public.material_pages
for each row
execute function public.guard_material_page_source();

create or replace function public.guard_material_chunk_set_state()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if tg_op = 'INSERT'
    and current_user <> 'postgres'
    and new.status <> 'staging'
  then
    raise exception 'Chunk sets must be created in staging state.';
  end if;

  if tg_op = 'UPDATE'
    and current_user <> 'postgres'
    and new.status is distinct from old.status
  then
    raise exception 'Chunk set state can only be changed through the activation workflow.';
  end if;

  return new;
end;
$function$;

create trigger material_chunk_sets_guard_state
before insert or update on public.material_chunk_sets
for each row
execute function public.guard_material_chunk_set_state();

create or replace function public.prepare_material_chunk()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  selected_set_id uuid;
  selected_job_id uuid;
  selected_set_status text;
begin
  if new.chunk_set_id is null then
    select chunk_set.id
    into selected_set_id
    from public.material_chunk_sets as chunk_set
    where chunk_set.material_id = new.material_id
      and chunk_set.status = 'active';

    new.chunk_set_id := selected_set_id;
  end if;

  if new.material_page_id is not null
    and not exists (
      select 1
      from public.material_pages as page
      where page.id = new.material_page_id
        and page.material_id = new.material_id
    )
  then
    raise exception 'Chunk page does not belong to this material.';
  end if;

  if new.chunk_set_id is not null then
    select chunk_set.ingestion_job_id, chunk_set.status
    into selected_job_id, selected_set_status
    from public.material_chunk_sets as chunk_set
    where chunk_set.id = new.chunk_set_id
      and chunk_set.material_id = new.material_id;

    if not found or selected_set_status not in ('staging', 'active') then
      raise exception 'Chunk set is not available for chunk writes.';
    end if;

    if selected_set_status = 'staging'
      and (
        new.material_page_id is null
        or not exists (
          select 1
          from public.material_pages as page
          where page.id = new.material_page_id
            and page.material_id = new.material_id
            and page.ingestion_job_id = selected_job_id
        )
      )
    then
      raise exception 'Staged chunks must reference a page from their ingestion job.';
    end if;
  end if;

  return new;
end;
$function$;

create trigger material_chunks_prepare_set
before insert or update of material_id, chunk_set_id, material_page_id
on public.material_chunks
for each row
execute function public.prepare_material_chunk();

create or replace function public.activate_material_chunk_set(
  p_material_id uuid,
  p_ingestion_job_id uuid,
  p_chunk_set_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  requesting_user uuid := auth.uid();
  current_review_status text;
  current_active_set_id uuid;
  selected_set_status text;
  selected_job_status text;
  chunk_count bigint;
  minimum_chunk_index integer;
  maximum_chunk_index integer;
  distinct_chunk_count bigint;
begin
  if requesting_user is null then
    raise exception 'Authentication is required.';
  end if;

  select material.review_status, material.active_chunk_set_id
  into current_review_status, current_active_set_id
  from public.materials as material
  where material.id = p_material_id
    and material.user_id = requesting_user
  for update;

  if not found then
    raise exception 'Material not found.';
  end if;

  select chunk_set.status
  into selected_set_status
  from public.material_chunk_sets as chunk_set
  where chunk_set.id = p_chunk_set_id
    and chunk_set.material_id = p_material_id
    and chunk_set.ingestion_job_id = p_ingestion_job_id
  for update;

  if not found then
    raise exception 'Chunk set not found.';
  end if;

  if selected_set_status = 'active'
    and current_active_set_id = p_chunk_set_id
    and current_review_status = 'approved'
  then
    return;
  end if;

  if selected_set_status <> 'staging' then
    raise exception 'Only a staging chunk set can be activated.';
  end if;

  select job.status
  into selected_job_status
  from public.material_ingestion_jobs as job
  where job.id = p_ingestion_job_id
    and job.material_id = p_material_id;

  if not found or selected_job_status <> 'completed' then
    raise exception 'Ingestion job must be completed before activation.';
  end if;

  if not exists (
    select 1
    from public.material_pages as page
    where page.material_id = p_material_id
      and page.ingestion_job_id = p_ingestion_job_id
  ) or exists (
    select 1
    from public.material_pages as page
    where page.material_id = p_material_id
      and page.ingestion_job_id = p_ingestion_job_id
      and (
        page.extraction_status <> 'completed'
        or page.original_text is null
        or page.review_status <> 'approved'
      )
  )
  then
    raise exception 'Every extracted page must be reviewed and approved before activation.';
  end if;

  if exists (
    select 1
    from public.material_chunks as chunk
    left join public.material_pages as page
      on page.id = chunk.material_page_id
     and page.material_id = chunk.material_id
    where chunk.chunk_set_id = p_chunk_set_id
      and (
        page.id is null
        or page.ingestion_job_id <> p_ingestion_job_id
        or page.extraction_status <> 'completed'
        or page.review_status <> 'approved'
        or chunk.page is distinct from page.page_number
      )
  )
  then
    raise exception 'Every staged chunk must reference an approved page from this ingestion job.';
  end if;

  select
    count(*),
    min(chunk.chunk_index),
    max(chunk.chunk_index),
    count(distinct chunk.chunk_index)
  into
    chunk_count,
    minimum_chunk_index,
    maximum_chunk_index,
    distinct_chunk_count
  from public.material_chunks as chunk
  where chunk.chunk_set_id = p_chunk_set_id;

  if chunk_count = 0
    or minimum_chunk_index <> 0
    or maximum_chunk_index <> chunk_count - 1
    or distinct_chunk_count <> chunk_count
  then
    raise exception 'Staged chunk indexes must be contiguous, unique, and start at zero.';
  end if;

  if exists (
    select 1
    from public.material_chunks as chunk
    where chunk.chunk_set_id = p_chunk_set_id
      and chunk.section_id is not null
      and not exists (
        select 1
        from public.material_outlines as outline
        cross join lateral jsonb_array_elements(
          case
            when jsonb_typeof(outline.items) = 'array' then outline.items
            else '[]'::jsonb
          end
        ) as item(value)
        where outline.material_id = p_material_id
          and item.value ->> 'id' = chunk.section_id::text
      )
  )
  then
    raise exception 'A staged chunk references a section that does not belong to this material.';
  end if;

  update public.material_chunk_sets
  set
    status = 'obsolete',
    obsolete_at = now()
  where material_id = p_material_id
    and status = 'active'
    and id <> p_chunk_set_id;

  update public.material_chunk_sets
  set
    status = 'active',
    activated_at = coalesce(activated_at, now()),
    obsolete_at = null
  where id = p_chunk_set_id
    and material_id = p_material_id;

  update public.materials
  set
    status = 'ready',
    review_status = 'approved',
    active_chunk_set_id = p_chunk_set_id,
    reviewed_at = now(),
    reviewed_by = requesting_user,
    updated_at = now()
  where id = p_material_id
    and user_id = requesting_user;
end;
$function$;

alter function public.activate_material_chunk_set(uuid, uuid, uuid)
  owner to postgres;

revoke all on function public.activate_material_chunk_set(uuid, uuid, uuid)
  from public, anon;
grant execute on function public.activate_material_chunk_set(uuid, uuid, uuid)
  to authenticated;

alter table public.material_ingestion_jobs enable row level security;
alter table public.material_pages enable row level security;
alter table public.material_chunk_sets enable row level security;

create policy "Users can read own material ingestion jobs"
  on public.material_ingestion_jobs for select
  using (
    exists (
      select 1
      from public.materials as material
      where material.id = material_id
        and material.user_id = (select auth.uid())
    )
  );

create policy "Users can insert own material ingestion jobs"
  on public.material_ingestion_jobs for insert
  with check (
    exists (
      select 1
      from public.materials as material
      where material.id = material_id
        and material.user_id = (select auth.uid())
    )
  );

create policy "Users can update own material ingestion jobs"
  on public.material_ingestion_jobs for update
  using (
    exists (
      select 1
      from public.materials as material
      where material.id = material_id
        and material.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.materials as material
      where material.id = material_id
        and material.user_id = (select auth.uid())
    )
  );

create policy "Users can read own material pages"
  on public.material_pages for select
  using (
    exists (
      select 1
      from public.materials as material
      where material.id = material_id
        and material.user_id = (select auth.uid())
    )
  );

create policy "Users can insert own material pages"
  on public.material_pages for insert
  with check (
    exists (
      select 1
      from public.materials as material
      where material.id = material_id
        and material.user_id = (select auth.uid())
    )
  );

create policy "Users can update own material pages"
  on public.material_pages for update
  using (
    exists (
      select 1
      from public.materials as material
      where material.id = material_id
        and material.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.materials as material
      where material.id = material_id
        and material.user_id = (select auth.uid())
    )
  );

create policy "Users can read own material chunk sets"
  on public.material_chunk_sets for select
  using (
    exists (
      select 1
      from public.materials as material
      where material.id = material_id
        and material.user_id = (select auth.uid())
    )
  );

create policy "Users can create staging chunk sets for own materials"
  on public.material_chunk_sets for insert
  with check (
    status = 'staging'
    and exists (
      select 1
      from public.materials as material
      where material.id = material_id
        and material.user_id = (select auth.uid())
    )
  );

create policy "Users can update staging chunk sets for own materials"
  on public.material_chunk_sets for update
  using (
    status = 'staging'
    and exists (
      select 1
      from public.materials as material
      where material.id = material_id
        and material.user_id = (select auth.uid())
    )
  )
  with check (
    status = 'staging'
    and exists (
      select 1
      from public.materials as material
      where material.id = material_id
        and material.user_id = (select auth.uid())
    )
  );

grant select, insert, update on table
  public.material_ingestion_jobs,
  public.material_pages,
  public.material_chunk_sets
to authenticated;

commit;
