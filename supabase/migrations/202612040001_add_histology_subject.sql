insert into public.subjects (name, is_system, user_id)
values ('Histology', true, null)
on conflict do nothing;
