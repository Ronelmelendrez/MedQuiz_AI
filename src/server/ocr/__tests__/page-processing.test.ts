import { describe, expect, it } from "vitest";
import {
  applyOcrResults,
  findPdfPagesNeedingOcr,
  MIN_PDF_TEXT_CHARACTERS_BEFORE_OCR,
} from "../page-processing";

describe("PDF OCR page processing", () => {
  it("selects only numbered pages with sparse selectable text", () => {
    const denseText = "A".repeat(MIN_PDF_TEXT_CHARACTERS_BEFORE_OCR);
    expect(
      findPdfPagesNeedingOcr([
        { page: 1, text: "" },
        { page: 2, text: "short title" },
        { page: 3, text: denseText },
        { page: null, text: "" },
      ]),
    ).toEqual([1, 2]);
  });

  it("uses non-empty OCR text but preserves selectable text for empty results", () => {
    const pages = [
      { page: 1, text: "short source text" },
      { page: 2, text: "" },
      { page: 3, text: "page with enough selectable source text" },
    ];

    expect(
      applyOcrResults(pages, [
        { page: 1, text: "recognized replacement", confidence: 0.82 },
        { page: 2, text: "", confidence: 0 },
        { page: 3, text: "", confidence: 0 },
      ]),
    ).toEqual([
      {
        page: 1,
        text: "recognized replacement",
        extractionMethod: "ocr",
        confidence: 0.82,
      },
      {
        page: 2,
        text: "",
        extractionMethod: "ocr",
        confidence: 0,
      },
      {
        page: 3,
        text: "page with enough selectable source text",
      },
    ]);
  });
});
