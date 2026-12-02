begin;
create extension if not exists pgtap;

select plan(4);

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

select * from finish();
rollback;
