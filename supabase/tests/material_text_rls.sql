begin;
create extension if not exists pgtap;

select plan(4);

insert into auth.users (id, email)
values
  ('33333333-3333-4333-8333-333333333333', 'text-owner@example.com'),
  ('44444444-4444-4444-8444-444444444444', 'text-other@example.com')
on conflict (id) do nothing;

insert into public.topics (id, subject_id, name, user_id)
select
  '55555555-5555-4555-8555-555555555555',
  subject.id,
  'Pasted text RLS test',
  '33333333-3333-4333-8333-333333333333'
from public.subjects as subject
where subject.is_system
order by subject.name
limit 1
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

insert into public.materials (
  id,
  user_id,
  topic_id,
  file_name,
  content_type,
  byte_size,
  storage_path,
  source_type,
  raw_text,
  source_sha256,
  status
)
values (
  '66666666-6666-4666-8666-666666666666',
  '33333333-3333-4333-8333-333333333333',
  '55555555-5555-4555-8555-555555555555',
  'Private pasted notes',
  'text/plain',
  20,
  null,
  'text',
  'Private source text',
  repeat('a', 64),
  'uploaded'
);

select is(
  (select count(*)::integer from public.materials
   where id = '66666666-6666-4666-8666-666666666666'),
  1,
  'the owner can read a text material'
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

select is(
  (select count(*)::integer from public.materials
   where id = '66666666-6666-4666-8666-666666666666'),
  0,
  'another user cannot read a text material'
);

update public.materials
set raw_text = 'Changed by another user'
where id = '66666666-6666-4666-8666-666666666666';

delete from public.materials
where id = '66666666-6666-4666-8666-666666666666';

reset role;

select is(
  (select raw_text from public.materials
   where id = '66666666-6666-4666-8666-666666666666'),
  'Private source text',
  'another user cannot edit a text material'
);

select is(
  (select count(*)::integer from public.materials
   where id = '66666666-6666-4666-8666-666666666666'),
  1,
  'another user cannot delete a text material'
);

select * from finish();
rollback;
