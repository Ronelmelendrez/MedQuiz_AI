import { z } from "zod";

export const autosaveAnswerSchema = z.object({
  sessionId: z.string().uuid(),
  questionId: z.string().uuid(),
  selected: z.enum(["A", "B", "C", "D", "E"]).nullable(),
  flagged: z.boolean(),
  timeSpent: z.number().int().nonnegative(),
});

export type AutosaveAnswerInput = z.infer<typeof autosaveAnswerSchema>;

export type ExamAnswer = {
  questionId: string;
  selected: "A" | "B" | "C" | "D" | "E" | null;
  flagged: boolean;
  timeSpent: number;
};
