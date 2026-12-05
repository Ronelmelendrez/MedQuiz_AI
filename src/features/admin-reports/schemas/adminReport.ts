import { z } from "zod";

export const REPORT_STATUSES = [
  "open",
  "reviewing",
  "resolved",
  "dismissed",
] as const;

export const REPORT_REASONS = [
  "wrong-answer",
  "off-source",
  "unclear",
  "other",
] as const;

export const reportStatusSchema = z.enum(REPORT_STATUSES);
export const reportReasonSchema = z.enum(REPORT_REASONS);

export const updateReportStatusSchema = z.object({
  reportId: z.string().uuid(),
  status: reportStatusSchema,
});

export type ReportStatus = z.infer<typeof reportStatusSchema>;

export type AdminReport = {
  id: string;
  reason: z.infer<typeof reportReasonSchema>;
  details: string | null;
  status: ReportStatus;
  createdAt: string;
  updatedAt: string;
  question: {
    id: string;
    stem: string;
    choices: Array<{ id: string; text: string }>;
    correct: string[];
    explanation: string;
    validationStatus:
      "unvalidated" | "auto-validated" | "reported" | "rejected";
    sourceDeleted: boolean;
  };
};
