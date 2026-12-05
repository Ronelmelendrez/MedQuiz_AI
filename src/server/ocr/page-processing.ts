export type SourcePageText = {
  page: number | null;
  text: string;
};

export type OcrPageResult = {
  page: number;
  text: string;
  confidence: number;
};

export type ProcessedSourcePage = SourcePageText & {
  extractionMethod?: "ocr";
  confidence?: number;
  visualAnalysisText?: string | null;
};

export const MIN_PDF_TEXT_CHARACTERS_BEFORE_OCR = 80;

function countMeaningfulCharacters(text: string) {
  return text.match(/[\p{L}\p{N}]/gu)?.length ?? 0;
}

export function findPdfPagesNeedingOcr(pages: SourcePageText[]) {
  return pages.flatMap(({ page, text }) =>
    page !== null &&
    countMeaningfulCharacters(text) < MIN_PDF_TEXT_CHARACTERS_BEFORE_OCR
      ? [page]
      : [],
  );
}

export function applyOcrResults(
  pages: SourcePageText[],
  results: OcrPageResult[],
): ProcessedSourcePage[] {
  const resultByPage = new Map(results.map((result) => [result.page, result]));

  return pages.map((page) => {
    if (page.page === null) return page;
    const result = resultByPage.get(page.page);
    if (!result) return page;

    if (!result.text.trim() && page.text.trim()) return page;

    return {
      ...page,
      text: result.text,
      extractionMethod: "ocr",
      confidence: result.confidence,
    };
  });
}
