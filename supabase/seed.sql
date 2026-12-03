-- Add local development seed data here.
insert into public.subjects (name, is_system, user_id)
values
  ('Anatomy', true, null),
  ('Histology', true, null),
  ('Physiology', true, null),
  ('Biochemistry', true, null),
  ('Pathology', true, null),
  ('Pharmacology', true, null),
  ('Microbiology', true, null),
  ('Immunology', true, null),
  ('Internal Medicine', true, null),
  ('Surgery', true, null),
  ('Pediatrics', true, null),
  ('Obstetrics and Gynecology', true, null),
  ('Neurology', true, null)
on conflict do nothing;
