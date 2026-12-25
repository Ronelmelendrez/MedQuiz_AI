begin;

update public.material_pages as page
set
  visual_analysis_status = 'not_required',
  visual_analysis_text = null,
  visual_analysis_provider = null,
  visual_analysis_model = null,
  visual_analysis_version = null,
  visual_analysis_error = null,
  updated_at = now()
from public.materials as material
where material.id = page.material_id
  and material.source_type = 'text'
  and page.visual_analysis_status = 'pending'
  and page.extraction_status in ('completed', 'missing')
  and not exists (
    select 1
    from public.material_ingestion_jobs as job
    where job.id = page.ingestion_job_id
      and job.status = 'processing'
  );

commit;
