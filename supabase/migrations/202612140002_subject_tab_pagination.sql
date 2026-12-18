create index if not exists quiz_configs_subject_created_id_idx
  on public.quiz_configs (subject_id, created_at desc, id desc);

create index if not exists exam_sessions_config_submitted_id_idx
  on public.exam_sessions (config_id, submitted_at desc, id desc)
  where submitted_at is not null;

create index if not exists questions_job_validation_id_idx
  on public.questions (job_id, validation_status, id desc);

create index if not exists answers_session_question_idx
  on public.answers (session_id, question_id);
