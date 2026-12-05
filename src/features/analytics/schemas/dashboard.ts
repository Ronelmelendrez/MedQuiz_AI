import { z } from "zod";

const idSchema = z.string().uuid();

export const dashboardSessionSchema = z.object({
  id: idSchema,
  job_id: idSchema.nullable(),
  config_id: idSchema,
  submitted_at: z.string().nullable(),
});

export const dashboardConfigSchema = z.object({
  id: idSchema,
  subject_id: idSchema,
  topic_id: idSchema.nullable(),
});

export const dashboardSubjectSchema = z.object({
  id: idSchema,
  name: z.string(),
});

export const dashboardTopicSchema = z.object({
  id: idSchema,
  subject_id: idSchema,
  name: z.string(),
});

export const dashboardQuestionSchema = z.object({
  id: idSchema,
  job_id: idSchema,
  correct: z.array(z.string()),
  topic: z.string().nullable(),
});

export const dashboardAnswerSchema = z.object({
  session_id: idSchema,
  question_id: idSchema,
  selected: z.array(z.string()).nullable(),
});

export type DashboardSourceData = {
  sessions: z.infer<typeof dashboardSessionSchema>[];
  configs: z.infer<typeof dashboardConfigSchema>[];
  subjects: z.infer<typeof dashboardSubjectSchema>[];
  topics: z.infer<typeof dashboardTopicSchema>[];
  questions: z.infer<typeof dashboardQuestionSchema>[];
  answers: z.infer<typeof dashboardAnswerSchema>[];
};

export type DashboardData = {
  completedQuizCount: number;
  questionCount: number;
  overallAccuracy: number | null;
  activeDays: number;
  activity: Array<{ date: string; weekday: string; count: number }>;
  subjects: Array<{
    id: string;
    name: string;
    accuracy: number;
    questionCount: number;
  }>;
  weakTopics: Array<{
    id: string;
    name: string;
    subjectId: string;
    subjectName: string;
    topicId: string | null;
    accuracy: number;
    questionCount: number;
  }>;
};
