begin;

select plan(28);

insert into auth.users (id, email)
values
  ('33333333-3333-4333-8333-333333333341', 'page-review-owner@example.com'),
  ('33333333-3333-4333-8333-333333333342', 'page-review-other@example.com')
on conflict (id) do nothing;

insert into public.topics (subject_id, name, user_id)
select
  subject.id,
  'Material page review',
  '33333333-3333-4333-8333-333333333341'
from public.subjects as subject
where subject.is_system
  and subject.name = 'Anatomy'
on conflict (user_id, subject_id, lower(name)) do nothing;

create temporary table material_page_review_state (
  upload_result jsonb,
  claim_result jsonb,
  persist_result jsonb,
  visual_result jsonb,
  complete_result jsonb,
  review_result jsonb,
  correction_result jsonb,
  activation_result jsonb,
  version_result jsonb,
  version_activation_result jsonb,
  failed_activation_result jsonb,
  config_id uuid,
  generation_job_id uuid,
  question_payload jsonb,
  active_generation_result jsonb,
  staged_generation_result jsonb,
  stale_generation_result jsonb,
  unauthorized_result jsonb,
  first_page_id uuid,
  second_page_id uuid,
  revised_page_id uuid,
  original_chunk_set_id uuid,
  revised_chunk_set_id uuid,
  material_id uuid,
  job_id uuid
);
grant select, insert, update on material_page_review_state to authenticated;
insert into material_page_review_state default values;

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"33333333-3333-4333-8333-333333333341","role":"authenticated"}',
  true
);
select set_config(
  'request.jwt.claim.sub',
  '33333333-3333-4333-8333-333333333341',
  true
);

update material_page_review_state
set upload_result = public.create_material_upload_job(
  '33333333-3333-4333-8333-333333333343',
  (
    select id
    from public.topics
    where user_id = '33333333-3333-4333-8333-333333333341'
      and name = 'Material page review'
  ),
  'page-review.pdf',
  'application/pdf',
  1024,
  '33333333-3333-4333-8333-333333333341/'
    || (
      select id::text
      from public.topics
      where user_id = '33333333-3333-4333-8333-333333333341'
        and name = 'Material page review'
    )
    || '/33333333-3333-4333-8333-333333333343.pdf'
);

select is(
  (select upload_result ->> 'ok' from material_page_review_state),
  'true',
  'the owner creates an ingestion job for a material'
);

update material_page_review_state
set claim_result = public.claim_material_ingestion_job(
  (upload_result ->> 'job_id')::uuid,
  300
);

select is(
  (select claim_result ->> 'ok' from material_page_review_state),
  'true',
  'the owner claims the ingestion job'
);

update material_page_review_state
set persist_result = public.persist_material_ingestion_batch(
  (upload_result ->> 'job_id')::uuid,
  (claim_result ->> 'fencing_token')::bigint,
  repeat('d', 64),
  jsonb_build_array(
    jsonb_build_object(
      'source_index', 1,
      'page_number', 1,
      'extraction_status', 'completed',
      'extraction_method', 'pdf_text',
      'original_text', 'Original first page text.',
      'confidence', null
    ),
    jsonb_build_object(
      'source_index', 2,
      'page_number', 2,
      'extraction_status', 'completed',
      'extraction_method', 'pdf_text',
      'original_text', 'Original second page text.',
      'confidence', null
    )
  ),
  jsonb_build_array(
    jsonb_build_object(
      'source_index', 1,
      'chunk_index', 0,
      'page', 1,
      'section_id', null,
      'content', 'Original first page text.'
    ),
    jsonb_build_object(
      'source_index', 2,
      'chunk_index', 1,
      'page', 2,
      'section_id', null,
      'content', 'Original second page text.'
    )
  )
);

select is(
  (select persist_result ->> 'ok' from material_page_review_state),
  'true',
  'the extraction worker stages both pages and chunks'
);

update material_page_review_state
set visual_result = public.persist_material_visual_analysis(
  (upload_result ->> 'job_id')::uuid,
  (claim_result ->> 'fencing_token')::bigint,
  jsonb_build_array(
    jsonb_build_object(
      'source_index', 1,
      'status', 'not_required'
    ),
    jsonb_build_object(
      'source_index', 2,
      'status', 'not_required'
    )
  )
);

select is(
  (select visual_result ->> 'ok' from material_page_review_state),
  'true',
  'the ingestion worker finalizes pages without visual content'
);

update material_page_review_state
set complete_result = public.complete_material_ingestion_job(
  (upload_result ->> 'job_id')::uuid,
  (claim_result ->> 'fencing_token')::bigint,
  2,
  2,
  '[]'::jsonb
);

select is(
  (select complete_result ->> 'ok' from material_page_review_state),
  'true',
  'ingestion completion leaves the staging set awaiting review'
);

update material_page_review_state
set
  material_id = (upload_result ->> 'material_id')::uuid,
  job_id = (upload_result ->> 'job_id')::uuid,
  first_page_id = (
    select page.id
    from public.material_pages as page
    where page.material_id = (upload_result ->> 'material_id')::uuid
      and page.source_index = 1
  ),
  second_page_id = (
    select page.id
    from public.material_pages as page
    where page.material_id = (upload_result ->> 'material_id')::uuid
      and page.source_index = 2
  ),
  original_chunk_set_id = (claim_result ->> 'chunk_set_id')::uuid;

update material_page_review_state
set review_result = public.review_material_page(
  material_id,
  first_page_id,
  'Original first page text.',
  'approved',
  jsonb_build_array(
    jsonb_build_object(
      'source_index', 1,
      'chunk_index', 0,
      'page', 1,
      'section_id', null,
      'content', 'Original first page text.'
    ),
    jsonb_build_object(
      'source_index', 2,
      'chunk_index', 1,
      'page', 2,
      'section_id', null,
      'content', 'Original second page text.'
    )
  )
);

select is(
  (select review_result ->> 'ok' from material_page_review_state),
  'true',
  'a completed page can be approved'
);

select is(
  (select review_result ->> 'activated' from material_page_review_state),
  'false',
  'the chunk set stays staged while another page is pending'
);

update material_page_review_state
set correction_result = public.review_material_page(
  material_id,
  second_page_id,
  'Corrected second page text.',
  'approved',
  jsonb_build_array(
    jsonb_build_object(
      'source_index', 1,
      'chunk_index', 0,
      'page', 1,
      'section_id', null,
      'content', 'Original first page text.'
    ),
    jsonb_build_object(
      'source_index', 2,
      'chunk_index', 1,
      'page', 2,
      'section_id', null,
      'content', 'Corrected second page text.'
    )
  )
);

select is(
  (select correction_result ->> 'review_status' from material_page_review_state),
  'pending',
  'changing corrected text forces the edited page back to pending review'
);

select is(
  (select correction_result ->> 'activated' from material_page_review_state),
  'false',
  'a corrected page cannot be approved in the same save'
);

update material_page_review_state
set activation_result = public.review_material_page(
  material_id,
  second_page_id,
  'Corrected second page text.',
  'approved',
  jsonb_build_array(
    jsonb_build_object(
      'source_index', 1,
      'chunk_index', 0,
      'page', 1,
      'section_id', null,
      'content', 'Original first page text.'
    ),
    jsonb_build_object(
      'source_index', 2,
      'chunk_index', 1,
      'page', 2,
      'section_id', null,
      'content', 'Corrected second page text.'
    )
  )
);

select is(
  (select activation_result ->> 'activated' from material_page_review_state),
  'true',
  'approving every staged page atomically activates the reviewed chunk set'
);

select is(
  (
    select material.review_status
    from public.materials as material
    where material.id = (
      select material_id from material_page_review_state
    )
  ),
  'approved',
  'activating a fully reviewed chunk set approves the material'
);

select is(
  (
    select chunk.content
    from public.material_chunks as chunk
    where chunk.chunk_set_id = (
      select original_chunk_set_id from material_page_review_state
    )
      and chunk.chunk_index = 1
  ),
  'Corrected second page text.',
  'the active chunks use corrected page content'
);

update material_page_review_state
set version_result = public.review_material_page(
  material_id,
  first_page_id,
  'Revised first page text.',
  'approved',
  jsonb_build_array(
    jsonb_build_object(
      'source_index', 1,
      'chunk_index', 0,
      'page', 1,
      'section_id', null,
      'content', 'Revised first page text.'
    ),
    jsonb_build_object(
      'source_index', 2,
      'chunk_index', 1,
      'page', 2,
      'section_id', null,
      'content', 'Corrected second page text.'
    )
  )
);

select is(
  (select version_result ->> 'revision_created' from material_page_review_state),
  'true',
  'correcting an active page creates a new staging revision'
);

select is(
  (
    select material.active_chunk_set_id
    from public.materials as material
    where material.id = (
      select material_id from material_page_review_state
    )
  ),
  (select original_chunk_set_id from material_page_review_state),
  'the previous active chunk set stays unchanged until the revision is approved'
);

select is(
  (
    select chunk.content
    from public.material_chunks as chunk
    where chunk.chunk_set_id = (
      select original_chunk_set_id from material_page_review_state
    )
      and chunk.chunk_index = 0
  ),
  'Original first page text.',
  'correction does not mutate chunks already in use'
);

update material_page_review_state
set
  revised_page_id = (version_result ->> 'page_id')::uuid,
  revised_chunk_set_id = (
    select chunk_set.id
    from public.material_chunk_sets as chunk_set
    where chunk_set.material_id = material_page_review_state.material_id
      and chunk_set.ingestion_job_id = (
        select page.ingestion_job_id
        from public.material_pages as page
        where page.id = (version_result ->> 'page_id')::uuid
      )
  );

select is(
  (
    select page.review_status
    from public.material_pages as page
    where page.id = (
      select revised_page_id from material_page_review_state
    )
  ),
  'pending',
  'the changed page in the new revision requires approval'
);

update material_page_review_state
set failed_activation_result = public.review_material_page(
  material_id,
  revised_page_id,
  'Revised first page text.',
  'approved',
  '[]'::jsonb
);

select is(
  (select failed_activation_result ->> 'code' from material_page_review_state),
  'VALIDATION',
  'invalid replacement chunks prevent revision approval'
);

select is(
  (
    select material.active_chunk_set_id
    from public.materials as material
    where material.id = (
      select material_id from material_page_review_state
    )
  ),
  (select original_chunk_set_id from material_page_review_state),
  'failed revision activation keeps the prior active chunk set unchanged'
);

with new_config as (
  insert into public.quiz_configs (
    user_id,
    subject_id,
    topic_id,
    difficulty,
    cognitive_level,
    format,
    count,
    source_mode
  )
  select
    '33333333-3333-4333-8333-333333333341',
    subject.id,
    topic.id,
    'intermediate',
    'recall',
    'single-best-answer',
    10,
    'material-only'
  from public.subjects as subject
  join public.topics as topic
    on topic.user_id = '33333333-3333-4333-8333-333333333341'
   and topic.name = 'Material page review'
  where subject.is_system
    and subject.name = 'Anatomy'
  returning id
)
update material_page_review_state
set config_id = new_config.id
from new_config;

with new_job as (
  insert into public.generation_jobs (user_id, config_id, status)
  select
    '33333333-3333-4333-8333-333333333341',
    state.config_id,
    'running'
  from material_page_review_state as state
  returning id
)
update material_page_review_state
set generation_job_id = new_job.id
from new_job;

update material_page_review_state
set question_payload = jsonb_build_array(jsonb_build_object(
  'type', 'anatomy',
  'stem', 'Which passage matches the approved source page?',
  'choices', jsonb_build_array(
    jsonb_build_object('id', 'A', 'text', 'First answer'),
    jsonb_build_object('id', 'B', 'text', 'Second answer'),
    jsonb_build_object('id', 'C', 'text', 'Third answer'),
    jsonb_build_object('id', 'D', 'text', 'Fourth answer')
  ),
  'correct', 'A',
  'explanation', 'The approved source supports this answer directly.',
  'distractor_notes', '{}'::jsonb,
  'source_chunk_ids', jsonb_build_array((
    select chunk.id::text
    from public.material_chunks as chunk
    where chunk.chunk_set_id = material_page_review_state.original_chunk_set_id
      and chunk.chunk_index = 0
  ))
));

update material_page_review_state
set active_generation_result =
  public.insert_generation_questions_if_sources_approved(
    generation_job_id,
    jsonb_build_array(jsonb_build_object(
      'material_id', material_id,
      'chunk_set_id', original_chunk_set_id
    )),
    question_payload
  );

select is(
  (select active_generation_result ->> 'ok' from material_page_review_state),
  'true',
  'generation continues to use the exact approved active set while a revision is staged'
);

select is(
  (
    select count(*)::integer
    from public.questions as question
    where question.job_id = (
      select generation_job_id from material_page_review_state
    )
  ),
  1,
  'successful generation inserts its question from the active set'
);

update material_page_review_state
set staged_generation_result =
  public.insert_generation_questions_if_sources_approved(
    generation_job_id,
    jsonb_build_array(jsonb_build_object(
      'material_id', material_id,
      'chunk_set_id', revised_chunk_set_id
    )),
    question_payload
  );

select is(
  (select staged_generation_result ->> 'code' from material_page_review_state),
  'VALIDATION',
  'generation rejects a staged revision that is not yet active'
);

select is(
  (
    select count(*)::integer
    from public.questions as question
    where question.job_id = (
      select generation_job_id from material_page_review_state
    )
  ),
  1,
  'rejecting a staged revision inserts no additional questions'
);

update material_page_review_state
set version_activation_result = public.review_material_page(
  material_id,
  revised_page_id,
  'Revised first page text.',
  'approved',
  jsonb_build_array(
    jsonb_build_object(
      'source_index', 1,
      'chunk_index', 0,
      'page', 1,
      'section_id', null,
      'content', 'Revised first page text.'
    ),
    jsonb_build_object(
      'source_index', 2,
      'chunk_index', 1,
      'page', 2,
      'section_id', null,
      'content', 'Corrected second page text.'
    )
  )
);

select is(
  (select version_activation_result ->> 'activated' from material_page_review_state),
  'true',
  'approving the corrected revision activates it'
);

select is(
  (
    select material.active_chunk_set_id
    from public.materials as material
    where material.id = (
      select material_id from material_page_review_state
    )
  ),
  (select revised_chunk_set_id from material_page_review_state),
  'the approved revision becomes the active chunk set'
);

select is(
  (
    select chunk.status
    from public.material_chunk_sets as chunk
    where chunk.id = (
      select original_chunk_set_id from material_page_review_state
    )
  ),
  'obsolete',
  'the previous chunk set is obsolete after revision activation'
);

update material_page_review_state
set stale_generation_result =
  public.insert_generation_questions_if_sources_approved(
    generation_job_id,
    jsonb_build_array(jsonb_build_object(
      'material_id', material_id,
      'chunk_set_id', original_chunk_set_id
    )),
    question_payload
  );

select is(
  (select stale_generation_result ->> 'code' from material_page_review_state),
  'VALIDATION',
  'generation rejects the previous chunk set after a new revision activates'
);

select is(
  (
    select count(*)::integer
    from public.questions as question
    where question.job_id = (
      select generation_job_id from material_page_review_state
    )
  ),
  1,
  'rejecting a stale revision inserts no additional questions'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"33333333-3333-4333-8333-333333333342","role":"authenticated"}',
  true
);
select set_config(
  'request.jwt.claim.sub',
  '33333333-3333-4333-8333-333333333342',
  true
);

update material_page_review_state
set unauthorized_result = public.review_material_page(
  material_id,
  revised_page_id,
  'Revised first page text.',
  'approved',
  '[]'::jsonb
);

select is(
  (select unauthorized_result ->> 'code' from material_page_review_state),
  'NOT_FOUND',
  'another user cannot review this material page'
);

select * from finish();

rollback;
