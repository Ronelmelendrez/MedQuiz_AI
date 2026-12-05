begin;

select plan(13);

insert into auth.users (id, email)
values (
  '31111111-1111-4111-8111-111111111111',
  'material-completion@example.com'
)
on conflict (id) do nothing;

insert into public.topics (subject_id, name, user_id)
select
  subject.id,
  'Ingestion completion lifecycle',
  '31111111-1111-4111-8111-111111111111'
from public.subjects as subject
where subject.is_system
  and subject.name = 'Anatomy'
on conflict (user_id, subject_id, lower(name)) do nothing;

create temporary table ingestion_test_state (
  upload_result jsonb,
  claim_result jsonb,
  persist_result jsonb,
  complete_result jsonb
);
grant select, insert, update on ingestion_test_state to authenticated;
insert into ingestion_test_state default values;

set local role authenticated;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{}', true);

select is(
  public.claim_material_ingestion_job(
    '00000000-0000-4000-8000-000000000001',
    300
  ) ->> 'code',
  'UNAUTHENTICATED',
  'an unauthenticated caller cannot claim an ingestion job'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"31111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);
select set_config(
  'request.jwt.claim.sub',
  '31111111-1111-4111-8111-111111111111',
  true
);

update ingestion_test_state
set upload_result = public.create_material_upload_job(
  '31111111-1111-4111-8111-111111111112',
  (
    select id
    from public.topics
    where user_id = '31111111-1111-4111-8111-111111111111'
      and name = 'Ingestion completion lifecycle'
  ),
  'completion-lifecycle.pdf',
  'application/pdf',
  1024,
  '31111111-1111-4111-8111-111111111111/'
    || (
      select id::text
      from public.topics
      where user_id = '31111111-1111-4111-8111-111111111111'
        and name = 'Ingestion completion lifecycle'
    )
    || '/31111111-1111-4111-8111-111111111112.pdf'
);

select is(
  (select upload_result ->> 'ok' from ingestion_test_state),
  'true',
  'upload creates a durable ingestion job'
);

select is(
  public.create_material_upload_job(
    '31111111-1111-4111-8111-111111111112',
    (
      select id
      from public.topics
      where user_id = '31111111-1111-4111-8111-111111111111'
        and name = 'Ingestion completion lifecycle'
    ),
    'completion-lifecycle.pdf',
    'application/pdf',
    1024,
    '31111111-1111-4111-8111-111111111111/'
      || (
        select id::text
        from public.topics
        where user_id = '31111111-1111-4111-8111-111111111111'
          and name = 'Ingestion completion lifecycle'
      )
      || '/31111111-1111-4111-8111-111111111112.pdf'
  ) ->> 'job_id',
  (select upload_result ->> 'job_id' from ingestion_test_state),
  'repeated upload requests return the original job'
);

update ingestion_test_state
set claim_result = public.claim_material_ingestion_job(
  (upload_result ->> 'job_id')::uuid,
  300
);

select is(
  (select claim_result ->> 'ok' from ingestion_test_state),
  'true',
  'the queued job can be claimed'
);

select is(
  public.claim_material_ingestion_job(
    (
      select (upload_result ->> 'job_id')::uuid
      from ingestion_test_state
    ),
    300
  ) ->> 'code',
  'VALIDATION',
  'duplicate delivery cannot claim a live lease'
);

update ingestion_test_state
set persist_result = public.persist_material_ingestion_batch(
  (upload_result ->> 'job_id')::uuid,
  (claim_result ->> 'fencing_token')::bigint,
  repeat('a', 64),
  jsonb_build_array(jsonb_build_object(
    'source_index', 1,
    'page_number', 1,
    'extraction_status', 'completed',
    'extraction_method', 'pdf_text',
    'original_text', 'Verified selectable source text for page one.',
    'confidence', null
  )),
  jsonb_build_array(jsonb_build_object(
    'source_index', 1,
    'chunk_index', 0,
    'page', 1,
    'section_id', null,
    'content', 'Verified selectable source text for page one.'
  ))
);

select is(
  (select persist_result ->> 'ok' from ingestion_test_state),
  'true',
  'page text and its source chunk are persisted'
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
  'the fully staged ingestion job completes'
);

select is(
  (
    select material.status
    from public.materials as material
    join ingestion_test_state as state
      on material.id = (state.upload_result ->> 'material_id')::uuid
  ),
  'ready',
  'completion records ingestion readiness'
);

select is(
  (
    select material.review_status
    from public.materials as material
    join ingestion_test_state as state
      on material.id = (state.upload_result ->> 'material_id')::uuid
  ),
  'pending',
  'ingestion completion does not approve the material'
);

select ok(
  (
    select material.active_chunk_set_id is null
    from public.materials as material
    join ingestion_test_state as state
      on material.id = (state.upload_result ->> 'material_id')::uuid
  ),
  'the unreviewed chunk set is not active'
);

select is(
  (
    select chunk_set.status
    from public.material_chunk_sets as chunk_set
    join ingestion_test_state as state
      on chunk_set.id = (state.complete_result ->> 'chunk_set_id')::uuid
  ),
  'staging',
  'the completed chunk set remains staged for review'
);

select throws_ok(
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
  'P0001',
  'Every extracted page must be reviewed and approved before activation.',
  'chunk activation is rejected until page review is complete'
);

select is(
  (
    select material.review_status
    from public.materials as material
    join ingestion_test_state as state
      on material.id = (state.upload_result ->> 'material_id')::uuid
  ),
  'pending',
  'a rejected activation leaves review pending'
);

select * from finish();
rollback;
