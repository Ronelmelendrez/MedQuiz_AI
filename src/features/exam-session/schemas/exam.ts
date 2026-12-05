import { z } from "zod";

export const autosaveAnswerSchema = z.object({
  sessionId: z.string().uuid(),
  questionId: z.string().uuid(),
  selected: z
    .array(z.enum(["A", "B", "C", "D", "E"]))
    .max(5)
    .refine((ids) => new Set(ids).size === ids.length)
    .nullable(),
  flagged: z.boolean(),
  timeSpent: z.number().int().nonnegative(),
});

export type AutosaveAnswerInput = z.infer<typeof autosaveAnswerSchema>;

export type ExamAnswer = {
  questionId: string;
  selected: string[] | null;
  flagged: boolean;
  timeSpent: number;
};
