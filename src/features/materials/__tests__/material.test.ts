import { describe, expect, it } from "vitest";
import {
  buildNotRequiredVisualAnalysisResults,
  buildMaterialIngestionPayload,
  canUploadMaterial,
  chunkMaterialPages,
  formatMaterialSize,
  getMaterialReviewSuccessToastMessage,
  inferMaterialContentType,
  normalizePastedText,
  splitTextIntoVirtualPages,
  topicNameFromFileName,
} from "../services/material";
import { validateMaterialInput } from "../services/material";
import {
  createTextMaterialJobResultSchema,
  MAX_PASTED_TEXT_LENGTH,
  textMaterialSchema,
} from "../schemas/material";

describe("pasted material job result", () => {
  it("parses created, duplicate, and error RPC responses", () => {
    const materialId = "dc31698e-6019-4ec8-9d8b-1ef2cc921754";
    const jobId = "6aaaf7b5-bd0c-4a21-bb6a-fb9afcceec0e";

    expect(
      createTextMaterialJobResultSchema.safeParse({
        ok: true,
        duplicate: false,
        material_id: materialId,
        job_id: jobId,
      }).success,
    ).toBe(true);
    expect(
      createTextMaterialJobResultSchema.safeParse({
        ok: true,
        duplicate: true,
        existing_title: "Existing notes",
      }).success,
    ).toBe(true);
    expect(
      createTextMaterialJobResultSchema.safeParse({
        ok: false,
        code: "VALIDATION",
        message: "Invalid material.",
      }).success,
    ).toBe(true);
  });
});

describe("material upload service", () => {
  it("returns success toast text only when a page or revision is approved", () => {
    expect(
      getMaterialReviewSuccessToastMessage({
        activated: true,
        reviewStatus: "approved",
      }),
    ).toBe("All pages are approved. This material revision is now active.");
    expect(
      getMaterialReviewSuccessToastMessage({
        activated: false,
        reviewStatus: "approved",
      }),
    ).toBe("Page approved.");
    expect(
      getMaterialReviewSuccessToastMessage({
        activated: false,
        reviewStatus: "pending",
      }),
    ).toBeNull();
  });

  it("marks every pasted-text section as not requiring visual analysis", () => {
    expect(buildNotRequiredVisualAnalysisResults([1, 2])).toEqual([
      {
        source_index: 1,
        status: "not_required",
        analysis_text: null,
        provider: null,
        model: null,
        version: null,
        error: null,
      },
      {
        source_index: 2,
        status: "not_required",
        analysis_text: null,
        provider: null,
        model: null,
        version: null,
        error: null,
      },
    ]);
  });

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

  it("uses a title-cased file name as the default topic name", () => {
    expect(topicNameFromFileName("cardiac-cycle_notes.pdf")).toBe(
      "Cardiac Cycle Notes",
    );
    expect(topicNameFromFileName(".pdf")).toBe("New Topic");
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

  it("maps chunks to durable source-page records and flags empty pages", () => {
    const staged = buildMaterialIngestionPayload(
      [
        {
          page: 1,
          text: "Chapter 1: Cardiac Cycle\nSystole begins.",
        },
        { page: 2, text: " \n " },
      ],
      "pdf_text",
      [
        {
          id: "c78e0d4b-1605-4db4-bf98-b2708e3f3c24",
          title: "Cardiac Cycle",
          startPage: 1,
          endPage: 1,
          selected: true,
        },
      ],
    );

    expect(staged.pages).toEqual([
      {
        source_index: 1,
        page_number: 1,
        extraction_status: "completed",
        extraction_method: "pdf_text",
        original_text: "Chapter 1: Cardiac Cycle\nSystole begins.",
        confidence: null,
      },
      {
        source_index: 2,
        page_number: 2,
        extraction_status: "missing",
        extraction_method: null,
        original_text: null,
        confidence: null,
      },
    ]);
    expect(staged.chunks).toHaveLength(2);
    expect(staged.chunks.every((chunk) => chunk.source_index === 1)).toBe(true);
    expect(staged.chunks.map((chunk) => chunk.chunk_index)).toEqual([0, 1]);
  });

  it("records an empty but completed OCR page with its confidence", () => {
    const staged = buildMaterialIngestionPayload(
      [
        {
          page: 1,
          text: "",
          extractionMethod: "ocr",
          confidence: 0,
        },
      ],
      "pdf_text",
      [],
    );

    expect(staged.pages).toEqual([
      {
        source_index: 1,
        page_number: 1,
        extraction_status: "completed",
        extraction_method: "ocr",
        original_text: "",
        confidence: 0,
      },
    ]);
    expect(staged.chunks).toEqual([]);
  });

  it("adds visual analysis to quiz chunks without merging it into extracted text", () => {
    const staged = buildMaterialIngestionPayload(
      [
        {
          page: 1,
          text: "The heart pumps blood.",
          visualAnalysisText:
            "The diagram labels the right and left ventricles.",
        },
      ],
      "pdf_text",
      [],
    );

    expect(staged.pages[0]?.original_text).toBe("The heart pumps blood.");
    expect(staged.chunks[0]?.content).toContain(
      "Visual analysis:\nThe diagram labels the right and left ventricles.",
    );
  });

  it("uses visual analysis to make an otherwise image-only page reviewable", () => {
    const staged = buildMaterialIngestionPayload(
      [
        {
          page: 1,
          text: "",
          visualAnalysisText:
            "The chart compares systolic and diastolic pressure.",
        },
      ],
      "pdf_text",
      [],
    );

    expect(staged.pages[0]).toMatchObject({
      extraction_status: "completed",
      extraction_method: "pdf_text",
      original_text: "",
    });
    expect(staged.chunks[0]?.content).toContain("systolic and diastolic");
  });

  it("rejects duplicate source-page identifiers", () => {
    expect(() =>
      buildMaterialIngestionPayload(
        [
          { page: 1, text: "First page" },
          { page: 1, text: "Second page" },
        ],
        "docx_text",
        [],
      ),
    ).toThrow("Source page identifiers must be unique.");
  });

  it("supports multiple virtual text pages without real page numbers", () => {
    const staged = buildMaterialIngestionPayload(
      [
        { page: null, text: "Section 1: Cardiac cycle\nSystole begins." },
        {
          page: null,
          text: "Section 2: Cardiac output\nStroke volume matters.",
        },
      ],
      "docx_text",
      [],
    );

    expect(staged.pages.map((page) => page.page_number)).toEqual([null, null]);
    expect(staged.chunks.map((chunk) => chunk.source_index)).toEqual([
      1, 1, 2, 2,
    ]);
    expect(staged.chunks.map((chunk) => chunk.page)).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });

  it("normalizes pasted text while preserving plain-text markup", () => {
    expect(
      normalizePastedText(
        "  First\u00a0line\t  \r\n\r\n\r\n<script>alert(1)</script>\u0000\u0085 ",
      ),
    ).toBe("First line\n\n<script>alert(1)</script>");
  });

  it("splits pasted text into virtual pages at readable boundaries", () => {
    expect(splitTextIntoVirtualPages("alpha\n\nbeta", 7)).toEqual([
      "alpha",
      "beta",
    ]);
  });

  it("validates pasted text content and its maximum length", () => {
    const base = {
      subjectId: "dc31698e-6019-4ec8-9d8b-1ef2cc921754",
      topicId: "6aaaf7b5-bd0c-4a21-bb6a-fb9afcceec0e",
      title: "Cardiac cycle notes",
    };

    expect(textMaterialSchema.safeParse({ ...base, text: "" }).success).toBe(
      false,
    );
    expect(
      textMaterialSchema.safeParse({ ...base, text: " \n " }).success,
    ).toBe(false);
    expect(
      textMaterialSchema.safeParse({
        ...base,
        text: "x".repeat(MAX_PASTED_TEXT_LENGTH + 1),
      }).success,
    ).toBe(false);
    expect(
      textMaterialSchema.safeParse({ ...base, text: "Valid notes" }).success,
    ).toBe(true);
    expect(
      textMaterialSchema.safeParse({
        ...base,
        topicId: null,
        text: "Notes without a topic",
      }).success,
    ).toBe(true);
  });

  it("validates material metadata", () => {
    const result = validateMaterialInput({
      subjectId: "dc31698e-6019-4ec8-9d8b-1ef2cc921754",
      topicId: "6aaaf7b5-bd0c-4a21-bb6a-fb9afcceec0e",
      fileName: "lecture.pdf",
      contentType: "application/pdf",
      byteSize: 1024,
    });

    expect(result.success).toBe(true);
    expect(
      validateMaterialInput({
        subjectId: "dc31698e-6019-4ec8-9d8b-1ef2cc921754",
        topicId: null,
        fileName: "lecture.pdf",
        contentType: "application/pdf",
        byteSize: 1024,
      }).success,
    ).toBe(true);
  });
});
