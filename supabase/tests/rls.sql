begin;
create extension if not exists pgtap;

select plan(21);

insert into auth.users (id, email)
values
  ('11111111-1111-4111-8111-111111111111', 'student-a@example.com'),
  ('22222222-2222-4222-8222-222222222222', 'student-b@example.com')
on conflict (id) do nothing;

select lives_ok(
  $$update public.profiles
    set role = 'admin'
    where id = '22222222-2222-4222-8222-222222222222'$$,
  'postgres can promote the first administrator'
);

select is(
  (select role from public.profiles
   where id = '22222222-2222-4222-8222-222222222222'),
  'admin',
  'trusted administrator promotion is persisted'
);

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);
select set_config(
  'request.jwt.claim.sub',
  '11111111-1111-4111-8111-111111111111',
  true
);

select is(
  auth.uid(),
  '11111111-1111-4111-8111-111111111111'::uuid,
  'authenticated test context resolves to the intended user'
);

select ok(
  not public.is_current_user_admin(),
  'new student profiles are not administrators'
);

select ok(
  not has_function_privilege(
    'anon',
    'public.is_current_user_admin()',
    'execute'
  ),
  'anonymous users cannot execute the admin-check helper'
);

select is(
  (select count(*)::integer from public.profiles
   where id = '11111111-1111-4111-8111-111111111111'),
  1,
  'signup created a profile before role escalation attempts'
);

select is(
  (select role from public.profiles
   where id = '11111111-1111-4111-8111-111111111111'),
  'user',
  'new student profiles default to the user role'
);

select throws_ok(
  $$update public.profiles
    set role = 'admin'
    where id = '11111111-1111-4111-8111-111111111111'$$,
  '42501',
  'Profile roles are managed by trusted administrators.',
  'students cannot grant themselves administrator access'
);

reset role;
select is(
  (select role from public.profiles
   where id = '11111111-1111-4111-8111-111111111111'),
  'user',
  'role remains user after the rejected update'
);
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);
select set_config(
  'request.jwt.claim.sub',
  '11111111-1111-4111-8111-111111111111',
  true
);

select throws_ok(
  $$insert into public.profiles (id, role)
    values ('11111111-1111-4111-8111-111111111111', 'admin')
  $$,
  '42501',
  'Profile roles are managed by trusted administrators.',
  'students cannot insert administrator roles'
);

reset role;
select is(
  (select role from public.profiles
   where id = '11111111-1111-4111-8111-111111111111'),
  'user',
  'role remains user after the rejected insert'
);
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);
select set_config(
  'request.jwt.claim.sub',
  '11111111-1111-4111-8111-111111111111',
  true
);

select throws_ok(
  $$insert into public.profiles (id, role)
    values ('11111111-1111-4111-8111-111111111111', 'user')
    on conflict (id) do update set role = 'admin'$$,
  '42501',
  'Profile roles are managed by trusted administrators.',
  'students cannot use upsert to grant administrator roles'
);

reset role;
select is(
  (select role from public.profiles
   where id = '11111111-1111-4111-8111-111111111111'),
  'user',
  'role remains user after the rejected upsert'
);
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);
select set_config(
  'request.jwt.claim.sub',
  '11111111-1111-4111-8111-111111111111',
  true
);

select throws_ok(
  $$select public.admin_update_question_report(
      '00000000-0000-4000-8000-000000000000',
      'resolved'
    )$$,
  '42501',
  'Administrator access is required.',
  'non-admin users cannot update report status'
);

select ok(
  exists (
    select 1
    from public.subjects
    where is_system and name = 'Anatomy'
  ),
  'authenticated users can read system subjects'
);

insert into public.subjects (name, is_system, user_id)
values ('My Subject', false, '11111111-1111-4111-8111-111111111111');

select ok(
  exists (
    select 1
    from public.subjects
    where name = 'My Subject'
  ),
  'users can create and read their own subject'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);
select set_config(
  'request.jwt.claim.sub',
  '22222222-2222-4222-8222-222222222222',
  true
);

select ok(
  public.is_current_user_admin(),
  'trusted administrator role is recognized'
);

select ok(
  not exists (
    select 1
    from public.subjects
    where name = 'My Subject'
  ),
  'another user cannot read a custom subject'
);

select ok(
  not exists (
    select 1
    from public.profiles
    where id = '11111111-1111-4111-8111-111111111111'
  ),
  'another user cannot read a student profile'
) ;

insert into public.topics (subject_id, name, user_id)
select
  subject.id,
  'Cardiac cycle',
  '11111111-1111-4111-8111-111111111111'
from public.subjects subject
where subject.is_system
order by subject.name
limit 1;

insert into public.materials (
  user_id,
  topic_id,
  file_name,
  content_type,
  byte_size,
  storage_path,
  status
)
select
  '11111111-1111-4111-8111-111111111111',
  topic.id,
  'lecture.pdf',
  'application/pdf',
  1024,
  '11111111-1111-4111-8111-111111111111/test/lecture.pdf',
  'uploaded'
from public.topics topic
where topic.user_id = '11111111-1111-4111-8111-111111111111'
limit 1;

select ok(
  exists (
    select 1
    from public.materials
    where user_id = '11111111-1111-4111-8111-111111111111'
  ),
  'a user can create and read own materials'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);
select set_config(
  'request.jwt.claim.sub',
  '22222222-2222-4222-8222-222222222222',
  true
);

select ok(
  not exists (
    select 1
    from public.materials
    where user_id = '11111111-1111-4111-8111-111111111111'
  ),
  'another user cannot read a student material'
);

select * from finish();
rollback;
