import {
  materialUploadSchema,
  MAX_MATERIAL_SIZE,
  MATERIAL_CONTENT_TYPES,
  type MaterialStatus,
} from "../schemas/material";

export function validateMaterialInput(input: unknown) {
  return materialUploadSchema.safeParse(input);
}

export function inferMaterialContentType(fileName: string, mimeType: string) {
  const allowedType = MATERIAL_CONTENT_TYPES.find((type) => type === mimeType);
  if (allowedType) return allowedType;

  const lowerName = fileName.toLowerCase();
  if (lowerName.endsWith(".pdf")) return "application/pdf";
  if (lowerName.endsWith(".docx")) {
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  }
  if (lowerName.endsWith(".pptx")) {
    return "application/vnd.openxmlformats-officedocument.presentationml.presentation";
  }

  return null;
}

export function isMaterialStatus(value: string): value is MaterialStatus {
  return ["uploaded", "parsing", "ready", "failed"].includes(value);
}

export function formatMaterialSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function canUploadMaterial(byteSize: number) {
  return byteSize > 0 && byteSize <= MAX_MATERIAL_SIZE;
}
