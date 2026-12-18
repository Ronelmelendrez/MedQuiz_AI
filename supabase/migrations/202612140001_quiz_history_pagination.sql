create index if not exists exam_sessions_user_started_id_idx
  on public.exam_sessions (user_id, started_at desc, id desc);
