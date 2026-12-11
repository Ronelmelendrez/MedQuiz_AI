begin;
create extension if not exists pgtap;

select plan(29);

insert into auth.users (id, email)
values
  ('55555555-5555-4555-8555-555555555551', 'workspace-owner@example.com'),
  ('66666666-6666-4666-8666-666666666661', 'workspace-other@example.com')
on conflict (id) do nothing;

insert into public.subjects (id, name, slug, is_system, user_id)
values (
  '55555555-5555-4555-8555-555555555552',
  'Workspace subject',
  'workspace-subject',
  false,
  '55555555-5555-4555-8555-555555555551'
)
on conflict (id) do nothing;

insert into public.topics (id, subject_id, name, user_id)
values
  (
    '55555555-5555-4555-8555-555555555553',
    '55555555-5555-4555-8555-555555555552',
    'Topic one',
    '55555555-5555-4555-8555-555555555551'
  ),
  (
    '55555555-5555-4555-8555-555555555554',
    '55555555-5555-4555-8555-555555555552',
    'Topic two',
    '55555555-5555-4555-8555-555555555551'
  )
on conflict (id) do nothing;

insert into public.materials (
  id, user_id, topic_id, file_name, content_type, byte_size, storage_path,
  status
)
values (
  '55555555-5555-4555-8555-555555555555',
  '55555555-5555-4555-8555-555555555551',
  '55555555-5555-4555-8555-555555555553',
  'workspace.pdf',
  'application/pdf',
  1024,
  '55555555-5555-4555-8555-555555555551/workspace.pdf',
  'ready'
)
on conflict (id) do nothing;

insert into public.quiz_configs (
  id, user_id, subject_id, topic_id, difficulty, cognitive_level, format,
  count, source_mode, name
)
values (
  '55555555-5555-4555-8555-555555555556',
  '55555555-5555-4555-8555-555555555551',
  '55555555-5555-4555-8555-555555555552',
  '55555555-5555-4555-8555-555555555553',
  'foundational',
  'recall',
  'single-best-answer',
  10,
  'material-only',
  'Workspace quiz'
)
on conflict (id) do nothing;

insert into public.generation_jobs (
  id, user_id, config_id, status, stage
)
values (
  '55555555-5555-4555-8555-555555555557',
  '55555555-5555-4555-8555-555555555551',
  '55555555-5555-4555-8555-555555555556',
  'completed',
  'Completed'
)
on conflict (id) do nothing;

insert into public.questions (
  id, job_id, type, stem, choices, correct, answer_mode, explanation,
  topic, validation_status, is_source_deleted
)
values
  (
    '55555555-5555-4555-8555-555555555558',
    '55555555-5555-4555-8555-555555555557',
    'anatomy',
    'Question one',
    '[{"id":"A","text":"Correct"},{"id":"B","text":"Incorrect"}]'::jsonb,
    array['A'],
    'single',
    'Explanation one',
    'Topic one',
    'auto-validated',
    false
  ),
  (
    '55555555-5555-4555-8555-555555555559',
    '55555555-5555-4555-8555-555555555557',
    'anatomy',
    '',
    '[]'::jsonb,
    array['A'],
    'single',
    '',
    'Topic one',
    'auto-validated',
    true
  )
on conflict (id) do nothing;

insert into public.exam_sessions (
  id, user_id, config_id, job_id, started_at, submitted_at
)
values
  (
    '55555555-5555-4555-8555-555555555560',
    '55555555-5555-4555-8555-555555555551',
    '55555555-5555-4555-8555-555555555556',
    '55555555-5555-4555-8555-555555555557',
    '2026-12-01T10:00:00Z',
    '2026-12-01T10:10:00Z'
  ),
  (
    '55555555-5555-4555-8555-555555555561',
    '55555555-5555-4555-8555-555555555551',
    '55555555-5555-4555-8555-555555555556',
    '55555555-5555-4555-8555-555555555557',
    '2026-12-02T10:00:00Z',
    '2026-12-02T10:10:00Z'
  )
on conflict (id) do nothing;

insert into public.answers (
  id, session_id, question_id, selected, flagged, updated_at
)
values
  (
    '55555555-5555-4555-8555-555555555562',
    '55555555-5555-4555-8555-555555555560',
    '55555555-5555-4555-8555-555555555558',
    array['B'],
    false,
    '2026-12-01T10:08:00Z'
  ),
  (
    '55555555-5555-4555-8555-555555555563',
    '55555555-5555-4555-8555-555555555560',
    '55555555-5555-4555-8555-555555555559',
    array['A'],
    false,
    '2026-12-01T10:08:00Z'
  ),
  (
    '55555555-5555-4555-8555-555555555564',
    '55555555-5555-4555-8555-555555555561',
    '55555555-5555-4555-8555-555555555558',
    array['A'],
    false,
    '2026-12-02T10:08:00Z'
  ),
  (
    '55555555-5555-4555-8555-555555555565',
    '55555555-5555-4555-8555-555555555561',
    '55555555-5555-4555-8555-555555555559',
    array['B'],
    true,
    '2026-12-02T10:08:00Z'
  )
on conflict (id) do nothing;

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"55555555-5555-4555-8555-555555555551","role":"authenticated"}',
  true
);
select set_config(
  'request.jwt.claim.sub',
  '55555555-5555-4555-8555-555555555551',
  true
);

select is(
  (select topic_count from public.subject_summary
   where subject_id = '55555555-5555-4555-8555-555555555552'),
  2,
  'subject summary counts both topics'
);

select is(
  (select quiz_count from public.subject_summary
   where subject_id = '55555555-5555-4555-8555-555555555552'),
  1,
  'subject summary counts its quiz configuration'
);

select is(
  (select submitted_attempt_count from public.subject_summary
   where subject_id = '55555555-5555-4555-8555-555555555552'),
  2,
  'subject summary counts only submitted attempts'
);

select is(
  (select average_score from public.subject_summary
   where subject_id = '55555555-5555-4555-8555-555555555552'),
  50.0::numeric,
  'subject summary calculates the average score'
);

select is(
  (select needs_review_count from public.subject_summary
   where subject_id = '55555555-5555-4555-8555-555555555552'),
  1,
  'a latest correct answer clears an earlier missed answer'
);

select is(
  (select material_count from public.topic_summary
   where topic_id = '55555555-5555-4555-8555-555555555553'),
  1,
  'topic summary counts materials'
);

select is(
  (select quiz_count from public.topic_summary
   where topic_id = '55555555-5555-4555-8555-555555555553'),
  1,
  'topic summary counts quizzes'
);

select is(
  (select latest_score from public.topic_summary
   where topic_id = '55555555-5555-4555-8555-555555555553'),
  50.0::numeric,
  'topic summary returns the latest submitted score'
);

select is(
  (select question_count from public.subject_quizzes
   where quiz_id = '55555555-5555-4555-8555-555555555556'),
  2,
  'quiz summary counts validated questions'
);

select is(
  (select attempt_count from public.subject_quizzes
   where quiz_id = '55555555-5555-4555-8555-555555555556'),
  2,
  'quiz summary counts submitted attempts'
);

select is(
  (select latest_score from public.subject_quizzes
   where quiz_id = '55555555-5555-4555-8555-555555555556'),
  50.0::numeric,
  'quiz summary returns its latest score'
);

select is(
  (select best_score from public.subject_quizzes
   where quiz_id = '55555555-5555-4555-8555-555555555556'),
  50.0::numeric,
  'quiz summary returns its best score'
);

select is(
  (select count(*)::integer from public.subject_review_questions
   where subject_id = '55555555-5555-4555-8555-555555555552'),
  1,
  'review view contains only questions needing review'
);

select is(
  (select question_id from public.subject_review_questions
   where subject_id = '55555555-5555-4555-8555-555555555552'),
  '55555555-5555-4555-8555-555555555559'::uuid,
  'review view retains the latest flagged question'
);

select ok(
  (select is_source_deleted from public.subject_review_questions
   where question_id = '55555555-5555-4555-8555-555555555559'),
  'review view marks questions whose source was deleted'
);

update public.quiz_configs
set topic_id = null, topic_deleted = true
where id = '55555555-5555-4555-8555-555555555556';

select is(
  (select quiz_count from public.subject_summary
   where subject_id = '55555555-5555-4555-8555-555555555552'),
  1,
  'a quiz remains attributed to its subject after its topic is deleted'
);

select is(
  (select submitted_attempt_count from public.subject_summary
   where subject_id = '55555555-5555-4555-8555-555555555552'),
  2,
  'submitted attempts remain attributed after the topic is deleted'
);

select is(
  (select count(*)::integer from public.subject_review_questions
   where subject_id = '55555555-5555-4555-8555-555555555552'),
  1,
  'review questions remain available after the topic is deleted'
);

select is(
  (select topic_name from public.subject_quizzes
   where quiz_id = '55555555-5555-4555-8555-555555555556'),
  null,
  'quiz summary handles a deleted topic with a null topic id'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"66666666-6666-4666-8666-666666666661","role":"authenticated"}',
  true
);
select set_config(
  'request.jwt.claim.sub',
  '66666666-6666-4666-8666-666666666661',
  true
);

select is(
  (select count(*)::integer from public.subject_summary
   where subject_id = '55555555-5555-4555-8555-555555555552'),
  0,
  'another user cannot read a custom subject summary'
);

select is(
  (select count(*)::integer from public.topic_summary
   where subject_id = '55555555-5555-4555-8555-555555555552'),
  0,
  'another user cannot read the owner topic summary'
);

select is(
  (select count(*)::integer from public.subject_quizzes
   where subject_id = '55555555-5555-4555-8555-555555555552'),
  0,
  'another user cannot read the owner quiz summaries'
);

select is(
  (select count(*)::integer from public.subject_review_questions
   where subject_id = '55555555-5555-4555-8555-555555555552'),
  0,
  'another user cannot read the owner review questions'
);

select is(
  (select count(*)::integer from public.exam_sessions
   where id in (
     '55555555-5555-4555-8555-555555555560',
     '55555555-5555-4555-8555-555555555561'
   )),
  0,
  'another user cannot read the owner exam sessions'
);

select is(
  (select count(*)::integer from public.answers
   where session_id = '55555555-5555-4555-8555-555555555561'),
  0,
  'another user cannot read the owner answers'
);

with updated as (
  update public.exam_sessions
  set submitted_at = now()
  where id = '55555555-5555-4555-8555-555555555561'
  returning id
)
select is(
  (select count(*)::integer from updated),
  0,
  'another user cannot update the owner exam session'
);

with updated as (
  update public.answers
  set flagged = false
  where id = '55555555-5555-4555-8555-555555555565'
  returning id
)
select is(
  (select count(*)::integer from updated),
  0,
  'another user cannot update the owner answer'
);

select * from finish();
rollback;
