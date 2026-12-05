import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  processPdfPages,
  recognizePdfPages,
  renderPdfVisualPages,
} from "../worker-client";

describe("OCR worker client", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("sends the PDF and requested pages to the local worker", async () => {
    vi.stubEnv("OCR_WORKER_URL", "http://127.0.0.1:8765");
    const pdfBytes = new ArrayBuffer(4);
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          pages: [{ page: 2, text: "Recognized text", confidence: 0.9 }],
          visual_pages: [2],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(recognizePdfPages(pdfBytes, [2])).resolves.toEqual([
      { page: 2, text: "Recognized text", confidence: 0.9 },
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      new URL("http://127.0.0.1:8765/process"),
      expect.objectContaining({
        method: "POST",
        body: pdfBytes,
        headers: {
          "Content-Type": "application/pdf",
          "X-OCR-Pages": "[2]",
        },
      }),
    );
  });

  it("rejects a response that does not match the requested page numbers", async () => {
    vi.stubEnv("OCR_WORKER_URL", "http://127.0.0.1:8765");
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>().mockResolvedValue(
        new Response(
          JSON.stringify({
            pages: [{ page: 3, text: "Unexpected page", confidence: 0.9 }],
            visual_pages: [],
          }),
          { status: 200 },
        ),
      ),
    );

    await expect(recognizePdfPages(new ArrayBuffer(4), [2])).rejects.toThrow(
      "did not match the requested pages",
    );
  });

  it("requires HTTPS and a token for remote workers", async () => {
    vi.stubEnv("OCR_WORKER_URL", "http://127.attacker.example:8765");

    await expect(recognizePdfPages(new ArrayBuffer(4), [1])).rejects.toThrow(
      "must use HTTPS",
    );
  });

  it("reports an unavailable or timed-out worker for safe ingestion retry", async () => {
    vi.stubEnv("OCR_WORKER_URL", "http://127.0.0.1:8765");
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new Error("The operation was aborted."));
    vi.stubGlobal("fetch", fetchMock);

    await expect(recognizePdfPages(new ArrayBuffer(4), [1])).rejects.toThrow(
      "The OCR worker is unavailable",
    );
    expect(fetchMock.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal);
  });

  it("accepts empty OCR page requests and returns visual candidates", async () => {
    vi.stubEnv("OCR_WORKER_URL", "http://127.0.0.1:8765");
    vi.stubGlobal(
      "fetch",
      vi
        .fn<typeof fetch>()
        .mockResolvedValue(
          new Response(JSON.stringify({ pages: [], visual_pages: [1, 4] }), {
            status: 200,
          }),
        ),
    );

    await expect(processPdfPages(new ArrayBuffer(4), [])).resolves.toEqual({
      pages: [],
      visualPages: [1, 4],
    });
  });

  it("renders visual pages in batches and verifies the returned page set", async () => {
    vi.stubEnv("OCR_WORKER_URL", "http://127.0.0.1:8765");
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          pages: [
            { page: 1, image: "aGVsbG8=" },
            { page: 2, image: "aGVsbG8=" },
          ],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      renderPdfVisualPages(new ArrayBuffer(4), [1, 2]),
    ).resolves.toEqual([
      { page: 1, image: "aGVsbG8=" },
      { page: 2, image: "aGVsbG8=" },
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      new URL("http://127.0.0.1:8765/render"),
      expect.objectContaining({
        headers: {
          "Content-Type": "application/pdf",
          "X-Visual-Pages": "[1,2]",
        },
      }),
    );
  });
});
