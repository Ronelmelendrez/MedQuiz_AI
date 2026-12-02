begin;
create extension if not exists pgtap;

select plan(6);

insert into auth.users (id, email)
values
  ('11111111-1111-4111-8111-111111111111', 'student-a@example.com'),
  ('22222222-2222-4222-8222-222222222222', 'student-b@example.com')
on conflict (id) do nothing;

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);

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

select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);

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

select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);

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
