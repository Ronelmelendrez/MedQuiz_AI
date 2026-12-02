grant usage on schema public to authenticated;

grant select, insert, update, delete on table
  public.profiles,
  public.subjects,
  public.topics,
  public.materials,
  public.material_outlines,
  public.quiz_configs,
  public.material_chunks,
  public.generation_jobs,
  public.questions,
  public.exam_sessions,
  public.answers,
  public.question_reports
to authenticated;
