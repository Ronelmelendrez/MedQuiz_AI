import "server-only";

import { isIP } from "node:net";
import { z } from "zod";
import type { OcrPageResult } from "./page-processing";

const workerResponseSchema = z.object({
  pages: z.array(
    z.object({
      page: z.number().int().positive(),
      text: z.string(),
      confidence: z.number().min(0).max(1),
    }),
  ),
  visual_pages: z.array(z.number().int().positive()),
});

const renderedPagesSchema = z.object({
  pages: z.array(
    z.object({
      page: z.number().int().positive(),
      image: z.string().regex(/^[A-Za-z0-9+/]+={0,2}$/),
    }),
  ),
});

const workerErrorSchema = z.object({ error: z.string() });
const DEFAULT_WORKER_URL = "http://127.0.0.1:8765";
const WORKER_TIMEOUT_MS = 15 * 60 * 1000;
const MAX_VISUAL_PAGES_PER_REQUEST = 3;
const MAX_VISUAL_IMAGE_BYTES = 5 * 1024 * 1024;

function isLoopbackHostname(hostname: string) {
  const normalized = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  return (
    normalized === "localhost" ||
    normalized === "::1" ||
    (isIP(normalized) === 4 && normalized.startsWith("127."))
  );
}

function getWorkerEndpoint() {
  let baseUrl: URL;
  try {
    baseUrl = new URL(process.env.OCR_WORKER_URL ?? DEFAULT_WORKER_URL);
  } catch {
    throw new Error("OCR_WORKER_URL must be a valid HTTP or HTTPS URL.");
  }

  if (
    !["http:", "https:"].includes(baseUrl.protocol) ||
    baseUrl.username ||
    baseUrl.password
  ) {
    throw new Error(
      "OCR_WORKER_URL must be an HTTP or HTTPS URL without credentials.",
    );
  }

  const token = process.env.OCR_WORKER_TOKEN?.trim();
  if (!isLoopbackHostname(baseUrl.hostname)) {
    if (baseUrl.protocol !== "https:") {
      throw new Error("Remote OCR_WORKER_URL values must use HTTPS.");
    }
    if (!token) {
      throw new Error("OCR_WORKER_TOKEN is required for a remote OCR worker.");
    }
  }

  return {
    endpoint: baseUrl,
    token,
  };
}

export async function recognizePdfPages(
  pdfBytes: ArrayBuffer,
  pageNumbers: number[],
): Promise<OcrPageResult[]> {
  return (await processPdfPages(pdfBytes, pageNumbers)).pages;
}

export async function processPdfPages(
  pdfBytes: ArrayBuffer,
  pageNumbers: number[],
): Promise<{ pages: OcrPageResult[]; visualPages: number[] }> {
  if (
    pageNumbers.length > 1000 ||
    new Set(pageNumbers).size !== pageNumbers.length ||
    pageNumbers.some((page) => !Number.isInteger(page) || page < 1)
  ) {
    throw new Error("The requested PDF page numbers are invalid.");
  }

  const { endpoint, token } = getWorkerEndpoint();
  const headers: Record<string, string> = {
    "Content-Type": "application/pdf",
    "X-OCR-Pages": JSON.stringify(pageNumbers),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(new URL("/process", endpoint), {
      method: "POST",
      headers,
      body: pdfBytes,
      cache: "no-store",
      signal: AbortSignal.timeout(WORKER_TIMEOUT_MS),
    });
  } catch (error) {
    throw new Error(
      "The OCR worker is unavailable. Start it and verify OCR_WORKER_URL.",
      { cause: error },
    );
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const workerError = workerErrorSchema.safeParse(payload);
    throw new Error(
      workerError.success
        ? workerError.data.error
        : `The OCR worker returned HTTP ${response.status}.`,
    );
  }

  const parsed = workerResponseSchema.safeParse(payload);
  if (!parsed.success) {
    throw new Error("The PDF worker returned an invalid response.");
  }

  const expectedPages = new Set(pageNumbers);
  const returnedPages = new Set(parsed.data.pages.map(({ page }) => page));
  if (
    returnedPages.size !== parsed.data.pages.length ||
    returnedPages.size !== expectedPages.size ||
    parsed.data.pages.some(({ page }) => !expectedPages.has(page))
  ) {
    throw new Error(
      "The OCR worker response did not match the requested pages.",
    );
  }

  const visualPages = new Set(parsed.data.visual_pages);
  if (
    visualPages.size !== parsed.data.visual_pages.length ||
    [...visualPages].some((page) => page < 1)
  ) {
    throw new Error("The PDF worker returned invalid visual page numbers.");
  }

  return { pages: parsed.data.pages, visualPages: [...visualPages] };
}

export async function renderPdfVisualPages(
  pdfBytes: ArrayBuffer,
  pageNumbers: number[],
): Promise<Array<{ page: number; image: string }>> {
  const allPages: Array<{ page: number; image: string }> = [];
  const uniquePages = new Set(pageNumbers);
  if (
    uniquePages.size !== pageNumbers.length ||
    pageNumbers.some((page) => !Number.isInteger(page) || page < 1)
  ) {
    throw new Error("The requested visual page numbers are invalid.");
  }

  for (
    let offset = 0;
    offset < pageNumbers.length;
    offset += MAX_VISUAL_PAGES_PER_REQUEST
  ) {
    const batch = pageNumbers.slice(
      offset,
      offset + MAX_VISUAL_PAGES_PER_REQUEST,
    );
    const { endpoint, token } = getWorkerEndpoint();
    const headers: Record<string, string> = {
      "Content-Type": "application/pdf",
      "X-Visual-Pages": JSON.stringify(batch),
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    let response: Response;
    try {
      response = await fetch(new URL("/render", endpoint), {
        method: "POST",
        headers,
        body: pdfBytes,
        cache: "no-store",
        signal: AbortSignal.timeout(WORKER_TIMEOUT_MS),
      });
    } catch (error) {
      throw new Error(
        "The PDF worker is unavailable while rendering visual pages.",
        { cause: error },
      );
    }

    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const workerError = workerErrorSchema.safeParse(payload);
      throw new Error(
        workerError.success
          ? workerError.data.error
          : `The PDF worker returned HTTP ${response.status}.`,
      );
    }

    const parsed = renderedPagesSchema.safeParse(payload);
    if (!parsed.success) {
      throw new Error("The PDF worker returned invalid rendered pages.");
    }
    const returnedPages = new Set(parsed.data.pages.map(({ page }) => page));
    if (
      returnedPages.size !== parsed.data.pages.length ||
      returnedPages.size !== batch.length ||
      batch.some((page) => !returnedPages.has(page)) ||
      parsed.data.pages.some(
        ({ image }) =>
          Math.floor((image.length * 3) / 4) > MAX_VISUAL_IMAGE_BYTES,
      )
    ) {
      throw new Error(
        "The PDF worker response did not match the requested visual pages.",
      );
    }
    allPages.push(...parsed.data.pages);
  }
  return allPages;
}
