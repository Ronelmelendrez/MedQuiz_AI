begin;

alter table public.material_pages
  add column visual_analysis_status text not null default 'pending'
    check (
      visual_analysis_status in ('pending', 'completed', 'not_required', 'failed')
    ),
  add column visual_analysis_text text,
  add column visual_analysis_provider text,
  add column visual_analysis_model text,
  add column visual_analysis_version integer,
  add column visual_analysis_error text;

update public.material_pages
set visual_analysis_status = 'not_required';

alter table public.material_pages
  add constraint material_pages_visual_analysis_metadata_check
  check (
    (
      visual_analysis_status = 'completed'
      and visual_analysis_provider = 'groq'
      and visual_analysis_model is not null
      and visual_analysis_version = 1
      and visual_analysis_error is null
    )
    or (
      visual_analysis_status = 'not_required'
      and visual_analysis_text is null
      and visual_analysis_provider is null
      and visual_analysis_model is null
      and visual_analysis_version is null
      and visual_analysis_error is null
    )
    or (
      visual_analysis_status = 'pending'
      and visual_analysis_text is null
      and visual_analysis_provider is null
      and visual_analysis_model is null
      and visual_analysis_version is null
      and visual_analysis_error is null
    )
    or (
      visual_analysis_status = 'failed'
      and visual_analysis_error is not null
      and length(visual_analysis_error) <= 2000
    )
  );

create or replace function public.guard_material_visual_analysis()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if (
    new.visual_analysis_status is distinct from old.visual_analysis_status
    or new.visual_analysis_text is distinct from old.visual_analysis_text
    or new.visual_analysis_provider is distinct from old.visual_analysis_provider
    or new.visual_analysis_model is distinct from old.visual_analysis_model
    or new.visual_analysis_version is distinct from old.visual_analysis_version
    or new.visual_analysis_error is distinct from old.visual_analysis_error
  ) and current_user <> 'postgres'
  then
    raise exception 'Visual analysis metadata must be written through the fenced ingestion function.';
  end if;

  if new.review_status = 'approved'
    and new.visual_analysis_status not in ('completed', 'not_required')
  then
    raise exception 'A page cannot be approved until visual analysis is complete.';
  end if;

  return new;
end;
$function$;

create trigger material_pages_guard_visual_analysis
before update on public.material_pages
for each row
execute function public.guard_material_visual_analysis();

create or replace function public.persist_material_visual_analysis(
  p_job_id uuid,
  p_fencing_token bigint,
  p_results jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  requesting_user uuid := auth.uid();
  selected_material public.materials%rowtype;
  selected_job public.material_ingestion_jobs%rowtype;
  result_count integer;
  updated_count integer;
begin
  if requesting_user is null then
    return jsonb_build_object(
      'ok', false,
      'code', 'UNAUTHENTICATED',
      'message', 'Please sign in again.'
    );
  end if;

  if jsonb_typeof(p_results) is distinct from 'array' then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'Visual analysis results must be an array.'
    );
  end if;

  result_count := jsonb_array_length(p_results);
  if result_count < 1 or result_count > 100 then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'Visual analysis batches must contain 1 to 100 pages.'
    );
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_results) as result(
      source_index integer,
      status text,
      analysis_text text,
      provider text,
      model text,
      version integer,
      error text
    )
    where result.source_index is null
      or result.source_index < 1
      or result.status is null
      or result.status not in ('completed', 'not_required', 'failed')
      or result.status = 'completed'
        and (
          result.provider is distinct from 'groq'
          or result.model is null
          or result.version is distinct from 1
          or result.error is not null
        )
      or result.status = 'not_required'
        and (
          result.analysis_text is not null
          or result.provider is not null
          or result.model is not null
          or result.version is not null
          or result.error is not null
        )
      or result.status = 'failed'
        and (
          result.error is null
          or length(result.error) > 2000
        )
      or result.analysis_text is not null
        and length(result.analysis_text) > 12000
  ) or exists (
    select 1
    from jsonb_to_recordset(p_results) as result(
      source_index integer,
      status text,
      analysis_text text,
      provider text,
      model text,
      version integer,
      error text
    )
    group by result.source_index
    having count(*) > 1
  )
  then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'Visual analysis metadata is invalid.'
    );
  end if;

  select material.*
  into selected_material
  from public.materials as material
  where material.user_id = requesting_user
    and material.active_ingestion_job_id = p_job_id
    and material.ingestion_fencing_token = p_fencing_token
  for update;

  if not found then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'This ingestion attempt is no longer current.'
    );
  end if;

  select *
  into selected_job
  from public.material_ingestion_jobs as job
  where job.id = p_job_id
    and job.material_id = selected_material.id
    and job.fencing_token = p_fencing_token
  for update;

  if not found
    or selected_job.status <> 'processing'
    or selected_job.lease_expires_at <= now()
  then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'The ingestion lease expired or was superseded.'
    );
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_results) as result(
      source_index integer,
      status text,
      analysis_text text,
      provider text,
      model text,
      version integer,
      error text
    )
    left join public.material_pages as page
      on page.material_id = selected_material.id
     and page.ingestion_job_id = p_job_id
     and page.source_index = result.source_index
    where page.id is null
      or page.extraction_status not in ('completed', 'missing')
      or page.visual_analysis_status <> 'pending'
  )
  then
    return jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'Visual analysis results do not match completed source pages.'
    );
  end if;

  update public.material_pages as page
  set
    visual_analysis_status = result.status,
    visual_analysis_text = result.analysis_text,
    visual_analysis_provider = result.provider,
    visual_analysis_model = result.model,
    visual_analysis_version = result.version,
    visual_analysis_error = result.error,
    updated_at = now()
  from jsonb_to_recordset(p_results) as result(
    source_index integer,
    status text,
    analysis_text text,
    provider text,
    model text,
    version integer,
    error text
  )
  where page.material_id = selected_material.id
    and page.ingestion_job_id = p_job_id
    and page.source_index = result.source_index
    and page.visual_analysis_status = 'pending';

  get diagnostics updated_count = row_count;
  if updated_count <> result_count then
    raise exception 'Visual analysis pages were already finalized or changed.';
  end if;

  return jsonb_build_object(
    'ok', true,
    'pages_updated', updated_count
  );
end;
$function$;

alter function public.persist_material_visual_analysis(uuid, bigint, jsonb)
  owner to postgres;
revoke all on function public.persist_material_visual_analysis(uuid, bigint, jsonb)
  from public, anon;
grant execute on function public.persist_material_visual_analysis(uuid, bigint, jsonb)
  to authenticated;

commit;
