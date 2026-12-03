import { describe, expect, it } from "vitest";
import {
  canUploadMaterial,
  formatMaterialSize,
  inferMaterialContentType,
} from "../services/material";
import { validateMaterialInput } from "../services/material";

describe("material upload service", () => {
  it("accepts PDF, DOCX, and PPTX files", () => {
    expect(inferMaterialContentType("lecture.pdf", "")).toBe("application/pdf");
    expect(inferMaterialContentType("lecture.docx", "")).toBe(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
    expect(inferMaterialContentType("lecture.pptx", "")).toBe(
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    );
  });

  it("rejects unsupported files", () => {
    expect(inferMaterialContentType("notes.txt", "text/plain")).toBeNull();
  });

  it("derives the content type from the file extension", () => {
    expect(inferMaterialContentType("lecture.pdf", "text/plain")).toBe(
      "application/pdf",
    );
  });

  it("rejects files larger than 50 MB", () => {
    expect(canUploadMaterial(50 * 1024 * 1024 + 1)).toBe(false);
  });

  it("formats upload sizes", () => {
    expect(formatMaterialSize(1024)).toBe("1 KB");
    expect(formatMaterialSize(5 * 1024 * 1024)).toBe("5.0 MB");
  });

  it("validates material metadata", () => {
    const result = validateMaterialInput({
      topicId: "6aaaf7b5-bd0c-4a21-bb6a-fb9afcceec0e",
      fileName: "lecture.pdf",
      contentType: "application/pdf",
      byteSize: 1024,
    });

    expect(result.success).toBe(true);
  });
});
