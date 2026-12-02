import { createClient } from "@/server/supabase/server";
import {
  dashboardAnswerSchema,
  dashboardConfigSchema,
  dashboardQuestionSchema,
  dashboardSessionSchema,
  dashboardSubjectSchema,
  dashboardTopicSchema,
  type DashboardSourceData,
} from "../schemas/dashboard";

const PAGE_SIZE = 1000;
const SESSION_LIMIT = 100;

export async function getDashboardSourceRepository(
  userId: string,
): Promise<DashboardSourceData> {
  const supabase = await createClient();
  const since = new Date();
  since.setUTCDate(since.getUTCDate() - 90);

  const { data: sessionData, error: sessionError } = await supabase
    .from("exam_sessions")
    .select("id,job_id,config_id,submitted_at")
    .eq("user_id", userId)
    .not("submitted_at", "is", null)
    .gte("submitted_at", since.toISOString())
    .order("submitted_at", { ascending: false })
    .limit(SESSION_LIMIT);

  if (sessionError) throw sessionError;

  const sessions = dashboardSessionSchema.array().parse(sessionData ?? []);
  const configIds = [...new Set(sessions.map((session) => session.config_id))];
  const jobIds = [
    ...new Set(
      sessions.flatMap((session) => (session.job_id ? [session.job_id] : [])),
    ),
  ];

  if (configIds.length === 0 || jobIds.length === 0) {
    return {
      sessions,
      configs: [],
      subjects: [],
      topics: [],
      questions: [],
      answers: [],
    };
  }

  const { data: configData, error: configError } = await supabase
    .from("quiz_configs")
    .select("id,subject_id,topic_id")
    .eq("user_id", userId)
    .in("id", configIds);

  if (configError) throw configError;

  const configs = dashboardConfigSchema.array().parse(configData ?? []);
  if (configs.length === 0) {
    return {
      sessions,
      configs,
      subjects: [],
      topics: [],
      questions: [],
      answers: [],
    };
  }

  const subjectIds = [...new Set(configs.map((config) => config.subject_id))];

  const { data: subjectData, error: subjectError } = await supabase
    .from("subjects")
    .select("id,name")
    .in("id", subjectIds);

  if (subjectError) throw subjectError;

  const { data: topicData, error: topicError } = await supabase
    .from("topics")
    .select("id,subject_id,name")
    .eq("user_id", userId)
    .limit(PAGE_SIZE);

  if (topicError) throw topicError;

  const questions: DashboardSourceData["questions"] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("questions")
      .select("id,job_id,correct,topic")
      .in("job_id", jobIds)
      .range(offset, offset + PAGE_SIZE - 1);

    if (error) throw error;

    const page = dashboardQuestionSchema.array().parse(data ?? []);
    questions.push(...page);
    if (page.length < PAGE_SIZE) break;
  }

  const sessionIds = sessions.map((session) => session.id);
  const answers: DashboardSourceData["answers"] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("answers")
      .select("session_id,question_id,selected")
      .in("session_id", sessionIds)
      .range(offset, offset + PAGE_SIZE - 1);

    if (error) throw error;

    const page = dashboardAnswerSchema.array().parse(data ?? []);
    answers.push(...page);
    if (page.length < PAGE_SIZE) break;
  }

  return {
    sessions,
    configs,
    subjects: dashboardSubjectSchema.array().parse(subjectData ?? []),
    topics: dashboardTopicSchema.array().parse(topicData ?? []),
    questions,
    answers,
  };
}
