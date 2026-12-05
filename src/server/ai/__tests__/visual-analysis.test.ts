import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("Groq PDF visual analysis", () => {
  it("sends selected page images to the configured vision model", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "local-test-key");
    vi.stubEnv("AI_API_KEY", "local-test-groq-key");
    vi.stubEnv("AI_BASE_URL", "https://api.groq.com/openai/v1");
    vi.stubEnv("AI_VISION_MODEL", "qwen/qwen3.8-27b");

    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  pages: [
                    {
                      page: 7,
                      hasEducationalVisual: true,
                      description:
                        "The diagram shows blood flowing through the heart.",
                    },
                  ],
                }),
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    vi.resetModules();

    const { analyzePdfVisualPages } = await import("../visual-analysis");
    await expect(
      analyzePdfVisualPages([{ page: 7, image: "aGVsbG8=" }]),
    ).resolves.toEqual([
      {
        page: 7,
        description: "The diagram shows blood flowing through the heart.",
      },
    ]);

    const [url, request] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    const body = JSON.parse(String(request?.body)) as {
      model: string;
      messages: Array<{
        content: string | Array<{ type: string; image_url?: { url: string } }>;
      }>;
    };
    expect(body.model).toBe("qwen/qwen3.8-27b");
    expect(body.messages[1]?.content).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "image_url",
          image_url: {
            url: "data:image/jpeg;base64,aGVsbG8=",
          },
        }),
      ]),
    );
  });

  it("rejects responses that omit or change the requested page set", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "local-test-key");
    vi.stubEnv("AI_API_KEY", "local-test-groq-key");
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>().mockResolvedValue(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    pages: [
                      {
                        page: 2,
                        hasEducationalVisual: false,
                        description: null,
                      },
                    ],
                  }),
                },
              },
            ],
          }),
          { status: 200 },
        ),
      ),
    );
    vi.resetModules();

    const { analyzePdfVisualPages } = await import("../visual-analysis");
    await expect(
      analyzePdfVisualPages([{ page: 1, image: "aGVsbG8=" }]),
    ).rejects.toThrow("unexpected page set");
  });

  it("retries a rate-limited vision request after the provider's suggested delay", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "local-test-key");
    vi.stubEnv("AI_API_KEY", "local-test-groq-key");
    vi.stubEnv("AI_BASE_URL", "https://api.groq.com/openai/v1");
    vi.stubEnv("AI_VISION_MODEL", "qwen/qwen3.8-27b");
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              message: "Rate limit reached. Please try again in 0.001s.",
            },
          }),
          { status: 429 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    pages: [
                      {
                        page: 4,
                        hasEducationalVisual: false,
                        description: null,
                      },
                    ],
                  }),
                },
              },
            ],
          }),
          { status: 200 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);
    vi.resetModules();

    const { analyzePdfVisualPages } = await import("../visual-analysis");
    await expect(
      analyzePdfVisualPages([{ page: 4, image: "aGVsbG8=" }]),
    ).resolves.toEqual([{ page: 4, description: null }]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
