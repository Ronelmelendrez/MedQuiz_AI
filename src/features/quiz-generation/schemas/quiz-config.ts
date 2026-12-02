import { z } from "zod";

export const difficultySchema = z.enum([
  "foundational",
  "intermediate",
  "advanced",
]);
export const cognitiveLevelSchema = z.enum([
  "recall",
  "application",
  "analysis",
]);
export const formatSchema = z.enum([
  "single-best-answer",
  "multiple-answer",
  "mixed",
]);
export const sourceModeSchema = z.enum(["material-only", "reference-assisted"]);
export const questionCountSchema = z.enum(["10", "20", "30", "50", "100"]);

export const sourceSectionSchema = z.object({
  materialId: z.string().uuid(),
  title: z.string().trim().min(2).max(120),
});

export const quizConfigFormSchema = z.object({
  name: z.string().trim().max(80).optional().default(""),
  subjectId: z.string().uuid(),
  topicId: z.string().uuid().nullable(),
  difficulty: difficultySchema,
  cognitiveLevel: cognitiveLevelSchema,
  format: formatSchema,
  count: z
    .number()
    .int()
    .refine((value) => [10, 20, 30, 50, 100].includes(value)),
  sourceMode: sourceModeSchema,
  vignettes: z.boolean(),
  explanations: z.boolean(),
  sourceSections: z.array(sourceSectionSchema).max(100),
});

export type QuizConfigForm = z.infer<typeof quizConfigFormSchema>;
export type QuizConfig = QuizConfigForm & {
  id: string;
  createdAt: string;
};
