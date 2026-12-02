import { z } from "zod";

export const questionChoiceSchema = z.object({
  id: z.enum(["A", "B", "C", "D", "E"]),
  text: z.string().trim().min(1).max(1000),
});

export const generatedQuestionSchema = z.object({
  type: z.enum([
    "anatomy",
    "mechanism",
    "disease",
    "pharmacology",
    "clinical-vignette",
  ]),
  stem: z.string().trim().min(20).max(5000),
  choices: z.array(questionChoiceSchema).min(4).max(5),
  correct: z.enum(["A", "B", "C", "D", "E"]),
  explanation: z.string().trim().min(20).max(5000),
  distractorNotes: z.record(z.string(), z.string()),
  subject: z.string().trim().min(1).optional(),
  topic: z.string().trim().min(1).optional(),
  sourceChunkIds: z.array(z.string().uuid()).min(1),
  sourceDocument: z.string().trim().min(1).max(255).optional(),
  sourcePage: z.number().int().positive().nullable().optional(),
  referenceAssisted: z.boolean().optional().default(false),
});

export const generatedQuestionBatchSchema = z.object({
  questions: z.array(generatedQuestionSchema).min(1).max(100),
});

export type GeneratedQuestion = z.infer<typeof generatedQuestionSchema>;

export type StoredQuestion = GeneratedQuestion & {
  id: string;
  jobId: string;
  validationStatus: "unvalidated" | "auto-validated" | "reported" | "rejected";
};
