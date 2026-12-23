begin;
create extension if not exists pgtap;

select plan(17);

insert into auth.users (id, email)
values
  ('33333333-3333-4333-8333-333333333333', 'subject-owner@example.com'),
  ('44444444-4444-4444-8444-444444444444', 'subject-other@example.com')
on conflict (id) do nothing;

insert into public.subjects (id, name, slug, is_system, user_id)
values (
  '33333333-3333-4333-8333-333333333334',
  'Subject owner custom',
  'subject-owner-custom',
  false,
  '33333333-3333-4333-8333-333333333333'
)
on conflict (id) do nothing;

insert into public.topics (id, subject_id, name, user_id)
values
  (
    '33333333-3333-4333-8333-333333333335',
    '33333333-3333-4333-8333-333333333334',
    'Private topic',
    '33333333-3333-4333-8333-333333333333'
  ),
  (
    '33333333-3333-4333-8333-333333333336',
    '33333333-3333-4333-8333-333333333334',
    'Destination topic',
    '33333333-3333-4333-8333-333333333333'
  ),
  (
    '33333333-3333-4333-8333-333333333339',
    '33333333-3333-4333-8333-333333333334',
    'Unassigned topic',
    '33333333-3333-4333-8333-333333333333'
  )
on conflict (id) do nothing;

insert into public.materials (
  id, user_id, topic_id, file_name, content_type, byte_size, storage_path
)
values (
  '33333333-3333-4333-8333-333333333337',
  '33333333-3333-4333-8333-333333333333',
  '33333333-3333-4333-8333-333333333335',
  'preserved.pdf',
  'application/pdf',
  1024,
  '33333333-3333-4333-8333-333333333333/preserved.pdf'
)
on conflict (id) do nothing;

insert into public.materials (
  id, user_id, topic_id, file_name, content_type, byte_size, storage_path
)
values (
  '33333333-3333-4333-8333-333333333340',
  '33333333-3333-4333-8333-333333333333',
  '33333333-3333-4333-8333-333333333339',
  'unassigned.pdf',
  'application/pdf',
  1024,
  '33333333-3333-4333-8333-333333333333/unassigned.pdf'
)
on conflict (id) do nothing;

insert into public.quiz_configs (
  id, user_id, subject_id, topic_id, difficulty, cognitive_level, format,
  count, source_mode
)
values (
  '33333333-3333-4333-8333-333333333338',
  '33333333-3333-4333-8333-333333333333',
  '33333333-3333-4333-8333-333333333334',
  '33333333-3333-4333-8333-333333333335',
  'foundational',
  'recall',
  'single-best-answer',
  10,
  'material-only'
)
on conflict (id) do nothing;

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}',
  true
);
select set_config(
  'request.jwt.claim.sub',
  '33333333-3333-4333-8333-333333333333',
  true
);

select ok(
  exists (
    select 1
    from public.subjects
    where id = '33333333-3333-4333-8333-333333333334'
  ),
  'a user can read their custom subject'
);

select ok(
  exists (
    select 1
    from public.topics
    where id = '33333333-3333-4333-8333-333333333335'
  ),
  'a user can read their own topic'
);

select is(
  (select count(*)::integer
   from public.subject_library_counts
   where subject_id = '33333333-3333-4333-8333-333333333334'),
  1,
  'subject counts view respects row-level security'
);

select is(
  (select material_count
   from public.topic_library_counts
   where topic_id = '33333333-3333-4333-8333-333333333335'),
  1,
  'topic counts view returns the owner material count'
);

select is(
  public.delete_topic_move_materials(
    '33333333-3333-4333-8333-333333333335',
    '33333333-3333-4333-8333-333333333336'
  ),
  1,
  'topic deletion moves files without deleting them'
);

select ok(
  exists (
    select 1
    from public.materials
    where id = '33333333-3333-4333-8333-333333333337'
      and topic_id = '33333333-3333-4333-8333-333333333336'
  ),
  'the original material remains under the selected destination topic'
);

select ok(
  not exists (
    select 1
    from public.topics
    where id = '33333333-3333-4333-8333-333333333335'
  ),
  'the source topic is deleted after its materials move'
);

select ok(
  exists (
    select 1
    from public.quiz_configs
    where id = '33333333-3333-4333-8333-333333333338'
      and topic_id is null
      and topic_deleted
  ),
  'quiz history stays and is marked as a deleted-topic config'
);

select is(
  public.delete_topic_move_materials(
    '33333333-3333-4333-8333-333333333339',
    null
  ),
  1,
  'topic deletion can move materials to No topic'
);

select ok(
  exists (
    select 1
    from public.materials
    where id = '33333333-3333-4333-8333-333333333340'
      and topic_id is null
      and subject_id = '33333333-3333-4333-8333-333333333334'
  ),
  'unassigned materials retain their subject'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated"}',
  true
);
select set_config(
  'request.jwt.claim.sub',
  '44444444-4444-4444-8444-444444444444',
  true
);

select ok(
  not exists (
    select 1
    from public.subjects
    where id = '33333333-3333-4333-8333-333333333334'
  ),
  'another user cannot read a custom subject'
);

select is(
  (select count(*)::integer
   from public.subject_library_counts
   where subject_id = '33333333-3333-4333-8333-333333333334'),
  0,
  'subject count view does not expose another user subject'
);

with updated as (
  update public.subjects
  set name = 'Unauthorized subject edit'
  where id = '33333333-3333-4333-8333-333333333334'
  returning id
)
select is(
  (select count(*)::integer from updated),
  0,
  'another user cannot update a custom subject'
);

select ok(
  not exists (
    select 1
    from public.topics
    where id = '33333333-3333-4333-8333-333333333336'
  ),
  'another user cannot read or modify the owner topic'
);

select is(
  (select count(*)::integer
   from public.topic_library_counts
   where topic_id = '33333333-3333-4333-8333-333333333336'),
  0,
  'topic count view does not expose another user topic'
);

with updated as (
  update public.topics
  set name = 'Unauthorized topic edit'
  where id = '33333333-3333-4333-8333-333333333336'
  returning id
)
select is(
  (select count(*)::integer from updated),
  0,
  'another user cannot update a custom topic'
);

select throws_ok(
  $$select public.delete_topic_move_materials(
      '33333333-3333-4333-8333-333333333336',
      null
    )$$,
  'P0002',
  'Topic not found.',
  'another user cannot delete a topic they do not own'
);

select * from finish();
rollback;
