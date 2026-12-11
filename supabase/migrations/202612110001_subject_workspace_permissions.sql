grant usage on schema public to authenticated;

grant select on table
  public.subjects,
  public.topics,
  public.materials,
  public.quiz_configs,
  public.exam_sessions,
  public.questions,
  public.answers
to authenticated;

grant select on
  public.subject_library_counts,
  public.topic_library_counts,
  public.subject_summary,
  public.topic_summary,
  public.subject_quizzes,
  public.subject_review_questions
to authenticated;
