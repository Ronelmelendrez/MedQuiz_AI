create index if not exists exam_sessions_config_submitted_idx
  on public.exam_sessions (config_id, submitted_at desc)
  where submitted_at is not null;

create or replace view public.subject_quizzes
with (security_invoker = true)
as
with attempt_scores as (
  select
    session.id as session_id,
    session.config_id,
    session.job_id,
    session.submitted_at,
    count(question.id)::integer as question_count,
    case
      when count(question.id) = 0 then null
      else round(
        100.0 * count(question.id) filter (
          where answer.selected is not null
            and cardinality(answer.selected) = cardinality(question.correct)
            and answer.selected @> question.correct
            and question.correct @> answer.selected
        ) / count(question.id),
        1
      )
    end as score
  from public.exam_sessions session
  left join public.questions question
    on question.job_id = session.job_id
   and question.validation_status = 'auto-validated'
  left join public.answers answer
    on answer.session_id = session.id
   and answer.question_id = question.id
  where session.submitted_at is not null
  group by session.id, session.config_id, session.job_id, session.submitted_at
),
latest_attempts as (
  select
    attempt_scores.*,
    row_number() over (
      partition by attempt_scores.config_id
      order by attempt_scores.submitted_at desc, attempt_scores.session_id desc
    ) as attempt_rank
  from attempt_scores
),
question_counts as (
  select
    job.config_id,
    count(distinct question.id)::integer as question_count
  from public.generation_jobs job
  join public.questions question
    on question.job_id = job.id
   and question.validation_status = 'auto-validated'
  group by job.config_id
),
available_jobs as (
  select
    job.id,
    job.config_id,
    row_number() over (
      partition by job.config_id
      order by job.created_at desc, job.id desc
    ) as job_rank
  from public.generation_jobs job
  where job.status = 'completed'
),
attempt_aggregates as (
  select
    config_id,
    count(*)::integer as attempt_count,
    max(score) as best_score,
    max(submitted_at) as last_attempt_at
  from attempt_scores
  group by config_id
)
select
  config.id as quiz_id,
  config.subject_id,
  config.topic_id,
  topic.name as topic_name,
  config.topic_deleted,
  config.name as quiz_name,
  config.count as configured_question_count,
  coalesce(question_counts.question_count, 0) as question_count,
  coalesce(attempt_aggregates.attempt_count, 0) as attempt_count,
  latest_attempts.score as latest_score,
  coalesce(latest_attempts.job_id, available_jobs.id) as latest_job_id,
  attempt_aggregates.best_score,
  attempt_aggregates.last_attempt_at,
  config.created_at
from public.quiz_configs config
left join public.topics topic
  on topic.id = config.topic_id
left join question_counts
  on question_counts.config_id = config.id
left join attempt_aggregates
  on attempt_aggregates.config_id = config.id
left join latest_attempts
  on latest_attempts.config_id = config.id
 and latest_attempts.attempt_rank = 1
left join available_jobs
  on available_jobs.config_id = config.id
 and available_jobs.job_rank = 1;

create or replace view public.subject_review_questions
with (security_invoker = true)
as
with ranked_answers as (
  select
    config.subject_id,
    config.topic_id,
    config.id as quiz_id,
    config.name as quiz_name,
    session.job_id,
    session.user_id,
    session.submitted_at,
    answer.updated_at as answered_at,
    question.id as question_id,
    question.stem,
    question.choices,
    question.correct,
    answer.selected,
    answer.flagged,
    question.explanation,
    question.source_document,
    question.source_page,
    question.is_source_deleted,
    case
      when config.topic_deleted then 'Topic deleted'
      else coalesce(topic.name, question.topic)
    end as topic_name,
    row_number() over (
      partition by config.subject_id, session.user_id, question.id
      order by session.submitted_at desc, answer.updated_at desc, session.id desc
    ) as answer_rank
  from public.exam_sessions session
  join public.quiz_configs config
    on config.id = session.config_id
  left join public.topics topic
    on topic.id = config.topic_id
  join public.questions question
    on question.job_id = session.job_id
   and question.validation_status = 'auto-validated'
  join public.answers answer
    on answer.session_id = session.id
   and answer.question_id = question.id
  where session.submitted_at is not null
)
select
  subject_id,
  topic_id,
  quiz_id,
  quiz_name,
  job_id,
  question_id,
  stem,
  choices,
  correct,
  selected,
  flagged,
  explanation,
  source_document,
  source_page,
  is_source_deleted,
  topic_name,
  submitted_at as last_attempt_at,
  answered_at
from ranked_answers
where answer_rank = 1
  and (
    flagged
    or selected is null
    or cardinality(selected) <> cardinality(correct)
    or not (selected @> correct and correct @> selected)
  );

create or replace view public.topic_summary
with (security_invoker = true)
as
with material_counts as (
  select
    material.topic_id,
    count(*)::integer as material_count,
    count(*) filter (where material.status = 'ready')::integer as ready_count,
    count(*) filter (
      where material.status in ('uploaded', 'parsing')
    )::integer as processing_count,
    max(material.created_at) as last_activity
  from public.materials material
  group by material.topic_id
),
quiz_counts as (
  select
    config.topic_id,
    count(*)::integer as quiz_count
  from public.quiz_configs config
  where config.topic_id is not null
  group by config.topic_id
),
latest_topic_attempts as (
  select
    config.topic_id,
    attempt.score,
    attempt.submitted_at,
    row_number() over (
      partition by config.topic_id
      order by attempt.submitted_at desc, attempt.session_id desc
    ) as attempt_rank
  from public.exam_sessions session
  join public.quiz_configs config
    on config.id = session.config_id
  join lateral (
    select
      count(question.id)::integer as question_count,
      case
        when count(question.id) = 0 then null
        else round(
          100.0 * count(question.id) filter (
            where answer.selected is not null
              and cardinality(answer.selected) = cardinality(question.correct)
              and answer.selected @> question.correct
              and question.correct @> answer.selected
          ) / count(question.id),
          1
        )
      end as score,
      session.submitted_at,
      session.id as session_id
    from public.questions question
    left join public.answers answer
      on answer.session_id = session.id
     and answer.question_id = question.id
    where question.job_id = session.job_id
      and question.validation_status = 'auto-validated'
  ) attempt on true
  where config.topic_id is not null
    and session.submitted_at is not null
  group by config.topic_id, attempt.score, attempt.submitted_at, attempt.session_id
)
select
  topic.id as topic_id,
  topic.subject_id,
  topic.name as topic_name,
  coalesce(material_counts.material_count, 0) as material_count,
  coalesce(material_counts.ready_count, 0) as ready_count,
  coalesce(material_counts.processing_count, 0) as processing_count,
  coalesce(quiz_counts.quiz_count, 0) as quiz_count,
  latest_topic_attempts.score as latest_score,
  latest_topic_attempts.submitted_at as latest_attempt_at,
  material_counts.last_activity
from public.topics topic
left join material_counts
  on material_counts.topic_id = topic.id
left join quiz_counts
  on quiz_counts.topic_id = topic.id
left join latest_topic_attempts
  on latest_topic_attempts.topic_id = topic.id
 and latest_topic_attempts.attempt_rank = 1;

create or replace view public.subject_summary
with (security_invoker = true)
as
with attempt_scores as (
  select
    session.id as session_id,
    config.subject_id,
    session.submitted_at,
    case
      when count(question.id) = 0 then null
      else round(
        100.0 * count(question.id) filter (
          where answer.selected is not null
            and cardinality(answer.selected) = cardinality(question.correct)
            and answer.selected @> question.correct
            and question.correct @> answer.selected
        ) / count(question.id),
        1
      )
    end as score
  from public.exam_sessions session
  join public.quiz_configs config
    on config.id = session.config_id
  left join public.questions question
    on question.job_id = session.job_id
   and question.validation_status = 'auto-validated'
  left join public.answers answer
    on answer.session_id = session.id
   and answer.question_id = question.id
  where session.submitted_at is not null
  group by session.id, config.subject_id, session.submitted_at
),
attempt_summary as (
  select
    subject_id,
    count(*)::integer as submitted_attempt_count,
    round(avg(score), 1) as average_score,
    max(submitted_at) as last_attempt_at
  from attempt_scores
  group by subject_id
),
review_summary as (
  select subject_id, count(*)::integer as needs_review_count
  from public.subject_review_questions
  group by subject_id
),
quiz_counts as (
  select subject_id, count(*)::integer as quiz_count
  from public.quiz_configs
  group by subject_id
),
topic_counts as (
  select subject_id, count(*)::integer as topic_count
  from public.topics
  group by subject_id
),
material_counts as (
  select
    topic.subject_id,
    count(material.id)::integer as material_count,
    count(material.id) filter (
      where material.status = 'ready'
    )::integer as ready_count,
    max(material.created_at) as last_material_at
  from public.topics topic
  left join public.materials material
    on material.topic_id = topic.id
  group by topic.subject_id
),
topic_activity as (
  select subject_id, max(created_at) as last_topic_created_at
  from public.topics
  group by subject_id
),
config_activity as (
  select subject_id, max(created_at) as last_quiz_created_at
  from public.quiz_configs
  group by subject_id
)
select
  subject.id as subject_id,
  subject.slug as subject_slug,
  subject.name as subject_name,
  subject.is_system,
  coalesce(topic_counts.topic_count, 0) as topic_count,
  coalesce(quiz_counts.quiz_count, 0) as quiz_count,
  coalesce(attempt_summary.submitted_attempt_count, 0)
    as submitted_attempt_count,
  attempt_summary.average_score,
  coalesce(review_summary.needs_review_count, 0) as needs_review_count,
  coalesce(material_counts.material_count, 0) as material_count,
  coalesce(material_counts.ready_count, 0) as ready_count,
  greatest(
    attempt_summary.last_attempt_at,
    topic_activity.last_topic_created_at,
    material_counts.last_material_at,
    config_activity.last_quiz_created_at
  ) as last_activity
from public.subjects subject
left join topic_counts
  on topic_counts.subject_id = subject.id
left join quiz_counts
  on quiz_counts.subject_id = subject.id
left join attempt_summary
  on attempt_summary.subject_id = subject.id
left join review_summary
  on review_summary.subject_id = subject.id
left join material_counts
  on material_counts.subject_id = subject.id
left join topic_activity
  on topic_activity.subject_id = subject.id
left join config_activity
  on config_activity.subject_id = subject.id;

grant select on public.subject_summary to authenticated;
grant select on public.topic_summary to authenticated;
grant select on public.subject_quizzes to authenticated;
grant select on public.subject_review_questions to authenticated;
