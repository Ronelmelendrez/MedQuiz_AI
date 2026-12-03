import { z } from "zod";

export const MAX_MATERIAL_SIZE = 50 * 1024 * 1024;
export const MATERIAL_CONTENT_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
] as const;

export const materialUploadSchema = z
  .object({
    topicId: z.string().uuid(),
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

export type Material = {
  id: string;
  topicId: string;
  fileName: string;
  contentType: string;
  byteSize: number;
  storagePath: string;
  status: MaterialStatus;
  pageCount: number | null;
  createdAt: string;
};
