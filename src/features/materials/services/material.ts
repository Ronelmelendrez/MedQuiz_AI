import {
  materialUploadSchema,
  MAX_MATERIAL_SIZE,
  type MaterialPageReviewStatus,
  type MaterialStatus,
} from "../schemas/material";
import type { OutlineItem } from "../schemas/outline";

export function validateMaterialInput(input: unknown) {
  return materialUploadSchema.safeParse(input);
}

export function normalizePastedText(value: string) {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, "")
    .split("\n")
    .map((line) => line.replace(/[\t ]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function splitTextIntoVirtualPages(text: string, pageLength = 10_000) {
  if (!Number.isInteger(pageLength) || pageLength < 1) {
    throw new Error("Virtual page length must be a positive integer.");
  }

  const pages: string[] = [];
  let remaining = text.trim();
  while (remaining.length > 0) {
    if (remaining.length <= pageLength) {
      pages.push(remaining);
      break;
    }

    const boundary = Math.max(
      remaining.lastIndexOf("\n\n", pageLength),
      remaining.lastIndexOf("\n", pageLength),
      remaining.lastIndexOf(" ", pageLength),
    );
    const splitAt = boundary > pageLength * 0.6 ? boundary : pageLength;
    pages.push(remaining.slice(0, splitAt).trim());
    remaining = remaining.slice(splitAt).trim();
  }

  return pages;
}

export function buildNotRequiredVisualAnalysisResults(sourceIndices: number[]) {
  return sourceIndices.map((sourceIndex) => ({
    source_index: sourceIndex,
    status: "not_required" as const,
    analysis_text: null,
    provider: null,
    model: null,
    version: null,
    error: null,
  }));
}

export function getMaterialReviewSuccessToastMessage(result: {
  activated: boolean;
  reviewStatus: MaterialPageReviewStatus;
}) {
  if (result.activated) {
    return "All pages are approved. This material revision is now active.";
  }
  if (result.reviewStatus === "approved") return "Page approved.";
  return null;
}

export function inferMaterialContentType(fileName: string, mimeType: string) {
  void mimeType;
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

export function topicNameFromFileName(fileName: string) {
  const name = fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .trim();
  return (
    name.replace(/\b[a-z]/g, (letter) => letter.toUpperCase()) || "New Topic"
  );
}

export function chunkMaterialPages(
  pages: Array<{ page: number | null; text: string }>,
  outlineItems: OutlineItem[] = [],
) {
  const chunks: Array<{
    page: number | null;
    chunkIndex: number;
    content: string;
  }> = [];

  for (const { page, text } of pages) {
    chunks.push(...chunkSingleMaterialPage(page, text, chunks.length));
  }

  return assignMaterialChunkSections(chunks, outlineItems);
}

function chunkSingleMaterialPage(
  page: number | null,
  text: string,
  firstChunkIndex: number,
) {
  const chunks: Array<{
    page: number | null;
    chunkIndex: number;
    content: string;
  }> = [];
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  let content = "";

  const flush = () => {
    if (content) {
      chunks.push({
        page,
        chunkIndex: firstChunkIndex + chunks.length,
        content,
      });
    }
    content = "";
  };

  for (const line of lines) {
    const isHeading =
      /^(?:(?:chapter|section|unit|module)\b|\d+(?:[.)]|\s))/i.test(line);
    if (isHeading) flush();

    let remaining = line;
    while (remaining.length > 0) {
      const available = 6000 - content.length - (content ? 1 : 0);
      if (available <= 0) {
        flush();
        continue;
      }

      if (remaining.length <= available) {
        content = `${content}${content ? "\n" : ""}${remaining}`;
        break;
      }

      const splitAt = remaining.lastIndexOf(" ", available);
      const boundary = splitAt > 0 ? splitAt : available;
      content = `${content}${content ? "\n" : ""}${remaining.slice(0, boundary)}`;
      remaining = remaining.slice(boundary).trim();
      flush();
    }

    if (isHeading) flush();
  }

  flush();
  return chunks;
}

export function buildMaterialIngestionPayload(
  pages: Array<{
    page: number | null;
    text: string;
    visualAnalysisText?: string | null;
    extractionMethod?: "ocr";
    confidence?: number;
  }>,
  extractionMethod: "pdf_text" | "docx_text" | "pptx_text",
  outlineItems: OutlineItem[],
) {
  const nonNullPages = new Set<number>();
  const pageRecords = pages.map((sourcePage, index) => {
    const { page, text } = sourcePage;
    if (page !== null && nonNullPages.has(page)) {
      throw new Error("Source page identifiers must be unique.");
    }
    if (page !== null) nonNullPages.add(page);
    const sourceIndex = index + 1;
    const hasText = text.trim().length > 0;
    const isOcrPage = sourcePage.extractionMethod === "ocr";
    const hasVisualAnalysis = Boolean(sourcePage.visualAnalysisText?.trim());
    if (
      isOcrPage &&
      (sourcePage.confidence === undefined ||
        !Number.isFinite(sourcePage.confidence) ||
        sourcePage.confidence < 0 ||
        sourcePage.confidence > 1)
    ) {
      throw new Error(
        "OCR pages must include a confidence score between 0 and 1.",
      );
    }
    return {
      source_index: sourceIndex,
      page_number: page,
      extraction_status:
        hasText || isOcrPage || hasVisualAnalysis
          ? ("completed" as const)
          : ("missing" as const),
      extraction_method:
        hasText || isOcrPage || hasVisualAnalysis
          ? isOcrPage
            ? "ocr"
            : extractionMethod
          : null,
      original_text: hasText || isOcrPage || hasVisualAnalysis ? text : null,
      confidence: isOcrPage ? sourcePage.confidence : null,
    };
  });

  const chunks: Array<{
    sourceIndex: number;
    chunkIndex: number;
    page: number | null;
    content: string;
  }> = [];
  pages.forEach(({ page, text, visualAnalysisText }, index) => {
    const pageText = [
      text,
      visualAnalysisText?.trim()
        ? `Visual analysis:\n${visualAnalysisText.trim()}`
        : "",
    ]
      .filter(Boolean)
      .join("\n\n");
    chunks.push(
      ...chunkSingleMaterialPage(page, pageText, chunks.length).map(
        (chunk) => ({
          sourceIndex: index + 1,
          chunkIndex: chunk.chunkIndex,
          page: chunk.page,
          content: chunk.content,
        }),
      ),
    );
  });
  const chunkRecords = assignMaterialChunkSections(chunks, outlineItems).map(
    (chunk) => ({
      source_index: chunk.sourceIndex,
      chunk_index: chunk.chunkIndex,
      page: chunk.page,
      section_id: chunk.sectionId,
      content: chunk.content,
    }),
  );

  return { pages: pageRecords, chunks: chunkRecords };
}

function normalizeHeading(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function assignMaterialChunkSections<
  T extends {
    page: number | null;
    chunkIndex: number;
    content: string;
  },
>(chunks: T[], outlineItems: OutlineItem[]) {
  const headingIndexes = outlineItems.map((item) => {
    const title = normalizeHeading(item.title);
    if (!title) return -1;
    return chunks.findIndex((chunk) =>
      chunk.content.split(/\r?\n/).some((line) => {
        const heading = normalizeHeading(line);
        return heading === title || heading.includes(title);
      }),
    );
  });

  return chunks.map((chunk, index) => {
    for (
      let sectionIndex = 0;
      sectionIndex < outlineItems.length;
      sectionIndex++
    ) {
      const section = outlineItems[sectionIndex];
      if (!section.id) continue;

      const headingIndex = headingIndexes[sectionIndex];
      const nextHeadingIndex = headingIndexes
        .slice(sectionIndex + 1)
        .filter((nextIndex) => nextIndex > headingIndex)
        .sort((left, right) => left - right)[0];
      const hasPageBounds =
        section.startPage !== null && section.endPage !== null;
      const isWithinHeadingRange =
        headingIndex >= 0 &&
        index >= headingIndex &&
        (nextHeadingIndex === undefined || index < nextHeadingIndex);
      const isWithinPageRange =
        hasPageBounds &&
        chunk.page !== null &&
        chunk.page >= section.startPage! &&
        chunk.page <= section.endPage!;

      if (
        (hasPageBounds &&
          isWithinPageRange &&
          (headingIndex < 0 || isWithinHeadingRange)) ||
        (!hasPageBounds && isWithinHeadingRange)
      ) {
        return { ...chunk, sectionId: section.id };
      }
    }

    return { ...chunk, sectionId: null };
  });
}
