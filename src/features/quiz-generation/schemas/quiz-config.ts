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
  "situational",
  "mixed",
]);
export const sourceModeSchema = z.enum(["material-only", "reference-assisted"]);
export const questionCountSchema = z.enum(["10", "20", "30", "50", "100"]);

export const sourceSectionSchema = z
  .object({
    materialId: z.string().uuid(),
    title: z.string().trim().min(2).max(120),
    scope: z.enum(["document", "section"]).optional().default("section"),
    sectionId: z.string().uuid().nullable().optional().default(null),
    sectionIndex: z
      .number()
      .int()
      .nonnegative()
      .nullable()
      .optional()
      .default(null),
    pageRangeStart: z
      .number()
      .int()
      .positive()
      .nullable()
      .optional()
      .default(null),
    pageRangeEnd: z
      .number()
      .int()
      .positive()
      .nullable()
      .optional()
      .default(null),
  })
  .superRefine((scope, context) => {
    if (
      scope.pageRangeStart !== null &&
      scope.pageRangeEnd !== null &&
      scope.pageRangeStart > scope.pageRangeEnd
    ) {
      context.addIssue({
        code: "custom",
        message: "Start page must be before or equal to end page.",
        path: ["pageRangeEnd"],
      });
    }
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
