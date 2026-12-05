begin;

select plan(15);

insert into auth.users (id, email)
values
  ('32222222-2222-4222-8222-222222222221', 'ingestion-owner@example.com'),
  ('32222222-2222-4222-8222-222222222222', 'other-owner@example.com')
on conflict (id) do nothing;

insert into public.topics (subject_id, name, user_id)
select
  subject.id,
  'Ingestion recovery lifecycle',
  '32222222-2222-4222-8222-222222222221'
from public.subjects as subject
where subject.is_system
  and subject.name = 'Anatomy'
on conflict (user_id, subject_id, lower(name)) do nothing;

create temporary table ingestion_test_state (
  upload_result jsonb,
  first_claim jsonb,
  resumed_claim jsonb,
  stale_persist jsonb,
  first_persist jsonb,
  duplicate_persist jsonb,
  complete_result jsonb
);
grant select, insert, update on ingestion_test_state to authenticated;
insert into ingestion_test_state default values;

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"32222222-2222-4222-8222-222222222221","role":"authenticated"}',
  true
);
select set_config(
  'request.jwt.claim.sub',
  '32222222-2222-4222-8222-222222222221',
  true
);

update ingestion_test_state
set upload_result = public.create_material_upload_job(
  '32222222-2222-4222-8222-222222222223',
  (
    select id
    from public.topics
    where user_id = '32222222-2222-4222-8222-222222222221'
      and name = 'Ingestion recovery lifecycle'
  ),
  'recovery-lifecycle.pdf',
  'application/pdf',
  2048,
  '32222222-2222-4222-8222-222222222221/'
    || (
      select id::text
      from public.topics
      where user_id = '32222222-2222-4222-8222-222222222221'
        and name = 'Ingestion recovery lifecycle'
    )
    || '/32222222-2222-4222-8222-222222222223.pdf'
);

select is(
  (select upload_result ->> 'ok' from ingestion_test_state),
  'true',
  'a recovery test upload creates its durable job'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"32222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);
select set_config(
  'request.jwt.claim.sub',
  '32222222-2222-4222-8222-222222222222',
  true
);

select is(
  public.claim_material_ingestion_job(
    (
      select (upload_result ->> 'job_id')::uuid
      from ingestion_test_state
    ),
    300
  ) ->> 'code',
  'NOT_FOUND',
  'another user cannot claim the uploaded material job'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"32222222-2222-4222-8222-222222222221","role":"authenticated"}',
  true
);
select set_config(
  'request.jwt.claim.sub',
  '32222222-2222-4222-8222-222222222221',
  true
);

update ingestion_test_state
set first_claim = public.claim_material_ingestion_job(
  (upload_result ->> 'job_id')::uuid,
  300
);

select is(
  (select first_claim ->> 'ok' from ingestion_test_state),
  'true',
  'the owner claims the initial processing attempt'
);

reset role;
update public.material_ingestion_jobs
set lease_expires_at = now() - interval '1 second'
where id = (
  select (upload_result ->> 'job_id')::uuid
  from ingestion_test_state
);

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"32222222-2222-4222-8222-222222222221","role":"authenticated"}',
  true
);
select set_config(
  'request.jwt.claim.sub',
  '32222222-2222-4222-8222-222222222221',
  true
);

update ingestion_test_state
set resumed_claim = public.claim_material_ingestion_job(
  (upload_result ->> 'job_id')::uuid,
  300
);

select is(
  (select resumed_claim ->> 'ok' from ingestion_test_state),
  'true',
  'an expired lease can be resumed'
);

select is(
  (select resumed_claim ->> 'fencing_token' from ingestion_test_state),
  (
    select (first_claim ->> 'fencing_token')::bigint + 1
    from ingestion_test_state
  )::text,
  'recovery advances the fencing token'
);

update ingestion_test_state
set stale_persist = public.persist_material_ingestion_batch(
  (upload_result ->> 'job_id')::uuid,
  (first_claim ->> 'fencing_token')::bigint,
  repeat('b', 64),
  jsonb_build_array(jsonb_build_object(
    'source_index', 1,
    'page_number', 1,
    'extraction_status', 'completed',
    'extraction_method', 'pdf_text',
    'original_text', 'Recovered source text for the first page.',
    'confidence', null
  )),
  jsonb_build_array(jsonb_build_object(
    'source_index', 1,
    'chunk_index', 0,
    'page', 1,
    'section_id', null,
    'content', 'Recovered source text for the first page.'
  ))
);

select is(
  (select stale_persist ->> 'code' from ingestion_test_state),
  'VALIDATION',
  'a stale worker cannot persist after lease recovery'
);

update ingestion_test_state
set first_persist = public.persist_material_ingestion_batch(
  (upload_result ->> 'job_id')::uuid,
  (resumed_claim ->> 'fencing_token')::bigint,
  repeat('b', 64),
  jsonb_build_array(jsonb_build_object(
    'source_index', 1,
    'page_number', 1,
    'extraction_status', 'completed',
    'extraction_method', 'pdf_text',
    'original_text', 'Recovered source text for the first page.',
    'confidence', null
  )),
  jsonb_build_array(jsonb_build_object(
    'source_index', 1,
    'chunk_index', 0,
    'page', 1,
    'section_id', null,
    'content', 'Recovered source text for the first page.'
  ))
);

select is(
  (select first_persist ->> 'ok' from ingestion_test_state),
  'true',
  'the recovered worker persists the source batch'
);

update ingestion_test_state
set duplicate_persist = public.persist_material_ingestion_batch(
  (upload_result ->> 'job_id')::uuid,
  (resumed_claim ->> 'fencing_token')::bigint,
  repeat('b', 64),
  jsonb_build_array(jsonb_build_object(
    'source_index', 1,
    'page_number', 1,
    'extraction_status', 'completed',
    'extraction_method', 'pdf_text',
    'original_text', 'Recovered source text for the first page.',
    'confidence', null
  )),
  jsonb_build_array(jsonb_build_object(
    'source_index', 1,
    'chunk_index', 0,
    'page', 1,
    'section_id', null,
    'content', 'Recovered source text for the first page.'
  ))
);

select is(
  (select duplicate_persist ->> 'ok' from ingestion_test_state),
  'true',
  'redelivery of the same batch is idempotent'
);

select is(
  (
    select count(*)::integer
    from public.material_pages as page
    join ingestion_test_state as state
      on page.ingestion_job_id = (state.upload_result ->> 'job_id')::uuid
  ),
  1,
  'recovery leaves one page record rather than a duplicate'
);

select is(
  (
    select count(*)::integer
    from public.material_chunks as chunk
    join ingestion_test_state as state
      on chunk.chunk_set_id = (state.resumed_claim ->> 'chunk_set_id')::uuid
  ),
  1,
  'repeated batch delivery leaves one staged chunk'
);

select is(
  (
    select count(*)::integer
    from public.material_chunk_sets as chunk_set
    join ingestion_test_state as state
      on chunk_set.ingestion_job_id = (state.upload_result ->> 'job_id')::uuid
    where chunk_set.status = 'staging'
  ),
  1,
  'recovery replaces the prior staging set instead of duplicating it'
);

update ingestion_test_state
set complete_result = public.complete_material_ingestion_job(
  (upload_result ->> 'job_id')::uuid,
  (resumed_claim ->> 'fencing_token')::bigint,
  1,
  1,
  '[]'::jsonb
);

select is(
  (select complete_result ->> 'ok' from ingestion_test_state),
  'true',
  'the recovered ingestion attempt can complete'
);

reset role;
update public.material_pages as page
set
  review_status = 'approved',
  reviewed_at = now(),
  reviewed_by = '32222222-2222-4222-8222-222222222221'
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
      (select (resumed_claim ->> 'fencing_token')::bigint
       from ingestion_test_state)
    )$$,
  'the recovered and reviewed chunk set can be activated'
);

select is(
  (
    select count(*)::integer
    from public.material_chunk_sets as chunk_set
    join ingestion_test_state as state
      on chunk_set.material_id = (state.upload_result ->> 'material_id')::uuid
    where chunk_set.status = 'active'
  ),
  1,
  'recovery leaves exactly one active chunk set'
);

select is(
  (
    select count(*)::integer
    from public.material_chunks as chunk
    join ingestion_test_state as state
      on chunk.chunk_set_id = (state.complete_result ->> 'chunk_set_id')::uuid
  ),
  1,
  'the activated set contains exactly one recovered chunk'
);

select * from finish();
rollback;
