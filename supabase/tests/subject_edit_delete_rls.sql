begin;
create extension if not exists pgtap;

select plan(17);

insert into auth.users (id, email)
values
  ('77777777-7777-4777-8777-777777777701', 'subject-edit-owner@example.com'),
  ('77777777-7777-4777-8777-777777777702', 'subject-edit-other@example.com')
on conflict (id) do nothing;

insert into public.subjects (id, name, slug, is_system, user_id)
values
  (
    '77777777-7777-4777-8777-777777777711',
    'Managed materials',
    'managed-materials',
    false,
    '77777777-7777-4777-8777-777777777701'
  ),
  (
    '77777777-7777-4777-8777-777777777712',
    'Quiz history only',
    'quiz-history-only',
    false,
    '77777777-7777-4777-8777-777777777701'
  ),
  (
    '77777777-7777-4777-8777-777777777713',
    'Empty subject',
    'empty-subject',
    false,
    '77777777-7777-4777-8777-777777777701'
  ),
  (
    '77777777-7777-4777-8777-777777777714',
    'Protected system subject',
    'protected-system-subject',
    true,
    null
  )
on conflict (id) do nothing;

insert into public.topics (id, subject_id, name, user_id)
values
  (
    '77777777-7777-4777-8777-777777777721',
    '77777777-7777-4777-8777-777777777713',
    'Empty topic one',
    '77777777-7777-4777-8777-777777777701'
  ),
  (
    '77777777-7777-4777-8777-777777777722',
    '77777777-7777-4777-8777-777777777713',
    'Empty topic two',
    '77777777-7777-4777-8777-777777777701'
  )
on conflict (id) do nothing;

insert into public.materials (
  id, user_id, subject_id, topic_id, file_name, content_type, byte_size,
  storage_path
)
values (
  '77777777-7777-4777-8777-777777777731',
  '77777777-7777-4777-8777-777777777701',
  '77777777-7777-4777-8777-777777777711',
  null,
  'unassigned.pdf',
  'application/pdf',
  1024,
  '77777777-7777-4777-8777-777777777701/unassigned.pdf'
)
on conflict (id) do nothing;

insert into public.quiz_configs (
  id, user_id, subject_id, topic_id, difficulty, cognitive_level, format,
  count, source_mode
)
values (
  '77777777-7777-4777-8777-777777777732',
  '77777777-7777-4777-8777-777777777701',
  '77777777-7777-4777-8777-777777777712',
  null,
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
  '{"sub":"77777777-7777-4777-8777-777777777701","role":"authenticated"}',
  true
);
select set_config(
  'request.jwt.claim.sub',
  '77777777-7777-4777-8777-777777777701',
  true
);

with updated as (
  update public.subjects
  set name = 'Renamed materials'
  where id = '77777777-7777-4777-8777-777777777711'
  returning name, slug
)
select is(
  (select name from updated),
  'Renamed materials',
  'an owner can rename a custom subject'
);

select is(
  (select slug
   from public.subjects
   where id = '77777777-7777-4777-8777-777777777711'),
  'managed-materials',
  'renaming leaves the subject slug unchanged'
);

select throws_ok(
  $$insert into public.subjects (name, slug, is_system, user_id)
    values (
      'Protected system subject',
      'reserved-name',
      false,
      '77777777-7777-4777-8777-777777777701'
    )$$,
  '23505',
  'Subject name is already in use.',
  'custom subjects cannot use predefined names'
);

select throws_ok(
  $$insert into public.subjects (name, slug, is_system, user_id)
    values (
      'renamed MATERIALS',
      'duplicate-name',
      false,
      '77777777-7777-4777-8777-777777777701'
    )$$,
  '23505',
  'duplicate key value violates unique constraint "subjects_user_name_ci_uq"',
  'custom subject names are case-insensitively unique per owner'
);

with updated as (
  update public.subjects
  set name = 'Unauthorized system edit'
  where id = '77777777-7777-4777-8777-777777777714'
  returning id
)
select is(
  (select count(*)::integer from updated),
  0,
  'predefined subjects cannot be renamed'
);

with deleted as (
  delete from public.subjects
  where id = '77777777-7777-4777-8777-777777777714'
  returning id
)
select is(
  (select count(*)::integer from deleted),
  0,
  'predefined subjects cannot be deleted'
);

select throws_ok(
  $$delete from public.subjects
    where id = '77777777-7777-4777-8777-777777777711'$$,
  '23503',
  'update or delete on table "subjects" violates foreign key constraint "materials_subject_id_fkey" on table "materials"',
  'materials protect their subject from deletion'
);

select ok(
  exists (
    select 1
    from public.materials
    where id = '77777777-7777-4777-8777-777777777731'
      and subject_id = '77777777-7777-4777-8777-777777777711'
      and topic_id is null
  ),
  'topicless materials remain assigned to and protect their subject'
);

select throws_ok(
  $$delete from public.subjects
    where id = '77777777-7777-4777-8777-777777777712'$$,
  '23503',
  'update or delete on table "subjects" violates foreign key constraint "quiz_configs_subject_id_fkey" on table "quiz_configs"',
  'quiz history protects its subject from deletion'
);

select ok(
  exists (
    select 1
    from public.quiz_configs
    where id = '77777777-7777-4777-8777-777777777732'
      and subject_id = '77777777-7777-4777-8777-777777777712'
  ),
  'quiz configuration remains after the blocked delete'
);

with deleted as (
  delete from public.subjects
  where id = '77777777-7777-4777-8777-777777777713'
  returning id
)
select is(
  (select count(*)::integer from deleted),
  1,
  'an empty custom subject can be deleted'
);

select is(
  (select count(*)::integer
   from public.topics
   where subject_id = '77777777-7777-4777-8777-777777777713'),
  0,
  'deleting an empty subject cascades to its empty topics'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"77777777-7777-4777-8777-777777777702","role":"authenticated"}',
  true
);
select set_config(
  'request.jwt.claim.sub',
  '77777777-7777-4777-8777-777777777702',
  true
);

with updated as (
  update public.subjects
  set name = 'Unauthorized owner edit'
  where id = '77777777-7777-4777-8777-777777777711'
  returning id
)
select is(
  (select count(*)::integer from updated),
  0,
  'another user cannot rename a custom subject'
);

with deleted as (
  delete from public.subjects
  where id = '77777777-7777-4777-8777-777777777711'
  returning id
)
select is(
  (select count(*)::integer from deleted),
  0,
  'another user cannot delete a custom subject'
);

select ok(
  exists (
    select 1
    from public.subjects
    where id = '77777777-7777-4777-8777-777777777714'
      and is_system
      and user_id is null
  ),
  'predefined subjects remain system-owned and ownerless'
);

select is(
  (select count(*)::integer
   from public.subjects
   where id = '77777777-7777-4777-8777-777777777711'),
  0,
  'another user cannot read a custom subject'
);

select ok(
  exists (
    select 1
    from public.subjects
    where id = '77777777-7777-4777-8777-777777777714'
      and is_system
  ),
  'authenticated users can still read predefined subjects'
);

select * from finish();
rollback;
