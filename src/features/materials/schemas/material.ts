import { z } from "zod";

export const MAX_MATERIAL_SIZE = 50 * 1024 * 1024;
export const MAX_PASTED_TEXT_LENGTH = 100_000;
export const MATERIAL_CONTENT_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
] as const;

export const textMaterialSchema = z.object({
  subjectId: z.string().uuid(),
  topicId: z.string().uuid().nullable(),
  title: z.string().trim().min(1, "Enter a title.").max(120),
  text: z
    .string()
    .min(1, "Paste some text.")
    .max(
      MAX_PASTED_TEXT_LENGTH,
      `Text must be ${MAX_PASTED_TEXT_LENGTH.toLocaleString()} characters or fewer.`,
    )
    .refine((text) => text.trim().length > 0, "Paste some text."),
});

export const createTextMaterialJobResultSchema = z.union([
  z.object({
    ok: z.literal(true),
    duplicate: z.literal(false),
    material_id: z.string().uuid(),
    job_id: z.string().uuid(),
  }),
  z.object({
    ok: z.literal(true),
    duplicate: z.literal(true),
    existing_title: z.string(),
  }),
  z.object({
    ok: z.literal(false),
    code: z.string(),
    message: z.string(),
  }),
]);

export const materialUploadSchema = z
  .object({
    subjectId: z.string().uuid(),
    topicId: z.string().uuid().nullable(),
    fileName: z
      .string()
      .trim()
      .min(1)
      .max(255)
      .refine(
        (name) => /\.(pdf|docx|pptx)$/i.test(name),
        "Choose a PDF, DOCX, or PPTX file",
      ),
    contentType: z.enum(MATERIAL_CONTENT_TYPES),
    byteSize: z
      .number()
      .int()
      .positive()
      .max(MAX_MATERIAL_SIZE, "Files must be 50 MB or smaller"),
  })
  .superRefine((value, context) => {
    const lowerName = value.fileName.toLowerCase();
    const expectedContentType = lowerName.endsWith(".pdf")
      ? "application/pdf"
      : lowerName.endsWith(".docx")
        ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        : lowerName.endsWith(".pptx")
          ? "application/vnd.openxmlformats-officedocument.presentationml.presentation"
          : null;

    if (!expectedContentType || value.contentType !== expectedContentType) {
      context.addIssue({
        code: "custom",
        message: "The file extension and content type do not match.",
        path: ["contentType"],
      });
    }
  });

export type MaterialUploadInput = z.infer<typeof materialUploadSchema>;

export type MaterialStatus = "uploaded" | "parsing" | "ready" | "failed";
export type MaterialReviewStatus = "pending" | "needs_correction" | "approved";
export type MaterialPageReviewStatus =
  "pending" | "needs_correction" | "approved";
export type MaterialVisualAnalysisStatus =
  "pending" | "completed" | "not_required" | "failed";
export type MaterialPage = {
  id: string;
  sourceIndex: number;
  pageNumber: number | null;
  extractionStatus:
    "pending" | "processing" | "completed" | "failed" | "missing";
  extractionMethod: "pdf_text" | "ocr" | "docx_text" | "pptx_text" | null;
  originalText: string | null;
  correctedText: string | null;
  confidence: number | null;
  visualAnalysisStatus: MaterialVisualAnalysisStatus;
  visualAnalysisText: string | null;
  visualAnalysisProvider: string | null;
  visualAnalysisModel: string | null;
  visualAnalysisVersion: number | null;
  visualAnalysisError: string | null;
  reviewStatus: MaterialPageReviewStatus;
};

export type Material = {
  id: string;
  subjectId: string;
  topicId: string | null;
  fileName: string;
  sourceType: "file" | "text";
  contentType: string;
  byteSize: number;
  storagePath: string | null;
  status: MaterialStatus;
  reviewStatus?: MaterialReviewStatus;
  pageCount: number | null;
  createdAt: string;
};
