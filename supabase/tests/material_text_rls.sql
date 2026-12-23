begin;
create extension if not exists pgtap;

select plan(4);

insert into auth.users (id, email)
values
  ('33333333-3333-4333-8333-333333333333', 'text-owner@example.com'),
  ('44444444-4444-4444-8444-444444444444', 'text-other@example.com')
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

select public.create_unassigned_text_material_job(
  '66666666-6666-4666-8666-666666666667',
  (
    select id
    from public.subjects
    where is_system
    order by name
    limit 1
  ),
  'Private pasted notes',
  'Private source text',
  repeat('a', 64),
  false
);

select is(
  (select count(*)::integer from public.materials
   where file_name = 'Private pasted notes'),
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
   where file_name = 'Private pasted notes'),
  0,
  'another user cannot read a text material'
);

update public.materials
set raw_text = 'Changed by another user'
where file_name = 'Private pasted notes';

delete from public.materials
where file_name = 'Private pasted notes';

reset role;

select is(
  (select raw_text from public.materials
   where file_name = 'Private pasted notes'),
  'Private source text',
  'another user cannot edit a text material'
);

select is(
  (select count(*)::integer from public.materials
   where file_name = 'Private pasted notes'),
  1,
  'another user cannot delete a text material'
);

select * from finish();
rollback;
