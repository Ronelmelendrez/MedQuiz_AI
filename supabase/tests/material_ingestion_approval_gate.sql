begin;

select plan(18);

insert into auth.users (id, email)
values
  ('33333333-3333-4333-8333-333333333331', 'approval-owner@example.com'),
  ('33333333-3333-4333-8333-333333333332', 'approval-other@example.com')
on conflict (id) do nothing;

insert into public.topics (subject_id, name, user_id)
select
  subject.id,
  'Ingestion approval gate',
  '33333333-3333-4333-8333-333333333331'
from public.subjects as subject
where subject.is_system
  and subject.name = 'Anatomy'
on conflict (user_id, subject_id, lower(name)) do nothing;

create temporary table ingestion_test_state (
  upload_result jsonb,
  claim_result jsonb,
  persist_result jsonb,
  complete_result jsonb,
  config_id uuid,
  generation_job_id uuid,
  question_payload jsonb,
  generation_result jsonb,
  rejected_generation jsonb
);
grant select, insert, update on ingestion_test_state to authenticated;
insert into ingestion_test_state default values;

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"33333333-3333-4333-8333-333333333331","role":"authenticated"}',
  true
);
select set_config(
  'request.jwt.claim.sub',
  '33333333-3333-4333-8333-333333333331',
  true
);

update ingestion_test_state
set upload_result = public.create_material_upload_job(
  '33333333-3333-4333-8333-333333333333',
  (
    select id
    from public.topics
    where user_id = '33333333-3333-4333-8333-333333333331'
      and name = 'Ingestion approval gate'
  ),
  'approval-gate.pdf',
  'application/pdf',
  1024,
  '33333333-3333-4333-8333-333333333331/'
    || (
      select id::text
      from public.topics
      where user_id = '33333333-3333-4333-8333-333333333331'
        and name = 'Ingestion approval gate'
    )
    || '/33333333-3333-4333-8333-333333333333.pdf'
);

select is(
  (select upload_result ->> 'ok' from ingestion_test_state),
  'true',
  'the upload request creates a durable job'
);

update ingestion_test_state
set claim_result = public.claim_material_ingestion_job(
  (upload_result ->> 'job_id')::uuid,
  300
);

select is(
  (select claim_result ->> 'ok' from ingestion_test_state),
  'true',
  'the owner claims the ingestion job'
);

update ingestion_test_state
set persist_result = public.persist_material_ingestion_batch(
  (upload_result ->> 'job_id')::uuid,
  (claim_result ->> 'fencing_token')::bigint,
  repeat('c', 64),
  jsonb_build_array(jsonb_build_object(
    'source_index', 1,
    'page_number', 1,
    'extraction_status', 'completed',
    'extraction_method', 'pdf_text',
    'original_text', 'Approval gate source text for the first page.',
    'confidence', null
  )),
  jsonb_build_array(jsonb_build_object(
    'source_index', 1,
    'chunk_index', 0,
    'page', 1,
    'section_id', null,
    'content', 'Approval gate source text for the first page.'
  ))
);

select is(
  (select persist_result ->> 'ok' from ingestion_test_state),
  'true',
  'page and chunk source records are persisted'
);

update ingestion_test_state
set complete_result = public.complete_material_ingestion_job(
  (upload_result ->> 'job_id')::uuid,
  (claim_result ->> 'fencing_token')::bigint,
  1,
  1,
  '[]'::jsonb
);

select is(
  (select complete_result ->> 'ok' from ingestion_test_state),
  'true',
  'ingestion completes before material approval'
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
    '33333333-3333-4333-8333-333333333331',
    subject.id,
    topic.id,
    'foundational',
    'recall',
    'single-best-answer',
    10,
    'material-only'
  from public.subjects as subject
  join public.topics as topic
    on topic.user_id = '33333333-3333-4333-8333-333333333331'
   and topic.name = 'Ingestion approval gate'
  where subject.is_system
    and subject.name = 'Anatomy'
  returning id
)
update ingestion_test_state
set config_id = new_config.id
from new_config;

with new_job as (
  insert into public.generation_jobs (user_id, config_id, status)
  select
    '33333333-3333-4333-8333-333333333331',
    state.config_id,
    'running'
  from ingestion_test_state as state
  returning id
)
update ingestion_test_state
set generation_job_id = new_job.id
from new_job;

update ingestion_test_state
set question_payload = jsonb_build_array(jsonb_build_object(
  'type', 'anatomy',
  'stem', 'Which structure is identified by the source passage?',
  'choices', jsonb_build_array(
    jsonb_build_object('id', 'A', 'text', 'First answer'),
    jsonb_build_object('id', 'B', 'text', 'Second answer'),
    jsonb_build_object('id', 'C', 'text', 'Third answer'),
    jsonb_build_object('id', 'D', 'text', 'Fourth answer')
  ),
  'correct', 'A',
  'explanation', 'The cited passage supports this answer directly.',
  'distractor_notes', '{}'::jsonb,
  'source_chunk_ids', jsonb_build_array((
    select chunk.id::text
    from public.material_chunks as chunk
    where chunk.chunk_set_id =
      (ingestion_test_state.claim_result ->> 'chunk_set_id')::uuid
  ))
));

update ingestion_test_state
set rejected_generation =
  public.insert_generation_questions_if_sources_approved(
    generation_job_id,
    jsonb_build_array(jsonb_build_object(
      'material_id', (upload_result ->> 'material_id')::uuid,
      'chunk_set_id', (claim_result ->> 'chunk_set_id')::uuid
    )),
    question_payload
  );

select is(
  (select rejected_generation ->> 'ok' from ingestion_test_state),
  'false',
  'generation rejects a material that has not been reviewed'
);

select is(
  (select rejected_generation ->> 'code' from ingestion_test_state),
  'VALIDATION',
  'the unapproved-material rejection is a readiness failure'
);

select is(
  (
    select count(*)::integer
    from public.questions as question
    join ingestion_test_state as state
      on question.job_id = state.generation_job_id
  ),
  0,
  'rejected generation inserts no questions'
);

reset role;
update public.material_pages as page
set
  review_status = 'approved',
  reviewed_at = now(),
  reviewed_by = '33333333-3333-4333-8333-333333333331'
where page.ingestion_job_id = (
  select (upload_result ->> 'job_id')::uuid
  from ingestion_test_state
);
set local role authenticated;

select lives_ok(
  $$select public.activate_material_chunk_set_fenced(
      (select (upload_result ->> 'material_id')::uuid
       from ingestion_test_state),
      (select (upload_result ->> 'job_id')::uuid
       from ingestion_test_state),
      (select (complete_result ->> 'chunk_set_id')::uuid
       from ingestion_test_state),
      (select (claim_result ->> 'fencing_token')::bigint
       from ingestion_test_state)
    )$$,
  'the reviewed chunk set activates'
);

select is(
  (
    select material.review_status
    from public.materials as material
    join ingestion_test_state as state
      on material.id = (state.upload_result ->> 'material_id')::uuid
  ),
  'approved',
  'activation approves only after page review'
);

update ingestion_test_state
set generation_result =
  public.insert_generation_questions_if_sources_approved(
    generation_job_id,
    jsonb_build_array(jsonb_build_object(
      'material_id', (upload_result ->> 'material_id')::uuid,
      'chunk_set_id', (claim_result ->> 'chunk_set_id')::uuid
    )),
    question_payload
  );

select is(
  (select generation_result ->> 'ok' from ingestion_test_state),
  'true',
  'approved active sources allow generation'
);

select is(
  (
    select count(*)::integer
    from public.questions as question
    join ingestion_test_state as state
      on question.job_id = state.generation_job_id
  ),
  1,
  'the authorized question is persisted exactly once'
);

select is(
  (
    select question.source_document
    from public.questions as question
    join ingestion_test_state as state
      on question.job_id = state.generation_job_id
  ),
  'approval-gate.pdf',
  'the generated question retains its source document snapshot'
);

select is(
  (
    select question.source_page
    from public.questions as question
    join ingestion_test_state as state
      on question.job_id = state.generation_job_id
  ),
  1,
  'the generated question retains its source page snapshot'
);

reset role;
update public.material_pages as page
set corrected_text = 'Corrected text requires a fresh approval.'
where page.ingestion_job_id = (
  select (upload_result ->> 'job_id')::uuid
  from ingestion_test_state
);
set local role authenticated;

select is(
  (
    select material.review_status
    from public.materials as material
    join ingestion_test_state as state
      on material.id = (state.upload_result ->> 'material_id')::uuid
  ),
  'pending',
  'changing page text invalidates material approval'
);

update ingestion_test_state
set rejected_generation =
  public.insert_generation_questions_if_sources_approved(
    generation_job_id,
    jsonb_build_array(jsonb_build_object(
      'material_id', (upload_result ->> 'material_id')::uuid,
      'chunk_set_id', (claim_result ->> 'chunk_set_id')::uuid
    )),
    question_payload
  );

select is(
  (select rejected_generation ->> 'code' from ingestion_test_state),
  'VALIDATION',
  'generation rejects page content after approval is invalidated'
);

select is(
  (
    select count(*)::integer
    from public.questions as question
    join ingestion_test_state as state
      on question.job_id = state.generation_job_id
  ),
  1,
  'approval invalidation inserts no additional questions'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"33333333-3333-4333-8333-333333333332","role":"authenticated"}',
  true
);
select set_config(
  'request.jwt.claim.sub',
  '33333333-3333-4333-8333-333333333332',
  true
);

select is(
  public.insert_generation_questions_if_sources_approved(
    (
      select generation_job_id
      from ingestion_test_state
    ),
    jsonb_build_array(jsonb_build_object(
      'material_id', (
        select (upload_result ->> 'material_id')::uuid
        from ingestion_test_state
      ),
      'chunk_set_id', (
        select (claim_result ->> 'chunk_set_id')::uuid
        from ingestion_test_state
      )
    )),
    (
      select question_payload
      from ingestion_test_state
    )
  ) ->> 'code',
  'NOT_FOUND',
  'another user cannot insert questions for this generation job'
);

reset role;
select is(
  (
    select count(*)::integer
    from public.questions as question
    join ingestion_test_state as state
      on question.job_id = state.generation_job_id
  ),
  1,
  'unauthorized generation leaves the historical question unchanged'
);

select * from finish();
rollback;
