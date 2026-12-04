import { describe, expect, it } from "vitest";
import {
  canUploadMaterial,
  chunkMaterialPages,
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

  it("preserves page numbers and ordered section-heading chunks", () => {
    const chunks = chunkMaterialPages([
      {
        page: 1,
        text: "Introductory content\nChapter 1: Cardiac Cycle\nSystole begins.",
      },
      { page: 2, text: "Diastole follows." },
    ]);

    expect(chunks.map(({ page, chunkIndex }) => [page, chunkIndex])).toEqual([
      [1, 0],
      [1, 1],
      [1, 2],
      [2, 3],
    ]);
    expect(chunks[1].content).toBe("Chapter 1: Cardiac Cycle");
  });

  it("assigns ordered chunks to stable outline section ids", () => {
    const chunks = chunkMaterialPages(
      [
        {
          page: 1,
          text: "Chapter 1: Cardiac Cycle\nSystole begins.",
        },
        { page: 2, text: "Diastole follows." },
        {
          page: 3,
          text: "Chapter 2: Cardiac Output\nStroke volume determines output.",
        },
      ],
      [
        {
          id: "c78e0d4b-1605-4db4-bf98-b2708e3f3c24",
          title: "Cardiac Cycle",
          startPage: 1,
          endPage: 2,
          selected: true,
        },
        {
          id: "d05745b4-1961-4fdb-ae55-2e98f0c5f6b8",
          title: "Cardiac Output",
          startPage: 3,
          endPage: 3,
          selected: true,
        },
      ],
    );

    expect(chunks.map(({ sectionId }) => sectionId)).toEqual([
      "c78e0d4b-1605-4db4-bf98-b2708e3f3c24",
      "c78e0d4b-1605-4db4-bf98-b2708e3f3c24",
      "c78e0d4b-1605-4db4-bf98-b2708e3f3c24",
      "d05745b4-1961-4fdb-ae55-2e98f0c5f6b8",
      "d05745b4-1961-4fdb-ae55-2e98f0c5f6b8",
    ]);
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
