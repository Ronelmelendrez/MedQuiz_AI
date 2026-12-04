import { afterEach, describe, expect, it, vi } from "vitest";
import type { QuizConfigFormValue as QuizConfigForm } from "@/features/quiz-generation";

const sourceChunkId = "6aaaf7b5-bd0c-4a21-bb6a-fb9afcceec0e";
const materialId = "86a71ea8-d754-4f2c-aaae-a2a8e8f19272";

function configureGroqTestEnvironment() {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "local-test-key");
  vi.stubEnv("AI_API_KEY", "local-test-groq-key");
  vi.stubEnv("AI_BASE_URL", "https://api.groq.com/openai/v1");
  vi.stubEnv("AI_MODEL", "openai/gpt-oss-120b");
}

function createGenerationInput() {
  return {
    config: {
      name: "Local Groq test",
      subjectId: materialId,
      topicId: null,
      difficulty: "intermediate",
      cognitiveLevel: "application",
      format: "single-best-answer",
      count: 10,
      sourceMode: "material-only",
      vignettes: false,
      explanations: true,
      sourceSections: [
        {
          materialId,
          title: "Entire document",
          scope: "document",
          sectionId: null,
          sectionIndex: null,
          pageRangeStart: null,
          pageRangeEnd: null,
        },
      ],
    } satisfies QuizConfigForm,
    sourceChunks: [
      {
        id: sourceChunkId,
        page: 1,
        content: "The glomerulus filters blood.",
      },
    ],
    subjectName: "Anatomy",
    topicName: "Renal system",
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("Groq-compatible question generation", () => {
  it("sends the configured model to the Groq chat completions endpoint", async () => {
    configureGroqTestEnvironment();

    const fetchMock = vi.fn(
      async (_input: RequestInfo | URL, init?: RequestInit) => {
        expect(String(_input)).toBe(
          "https://api.groq.com/openai/v1/chat/completions",
        );
        expect(new Headers(init?.headers).get("authorization")).toBe(
          "Bearer local-test-groq-key",
        );

        const requestBody = JSON.parse(String(init?.body)) as {
          model: string;
          max_completion_tokens: number;
          response_format: {
            type: string;
            json_schema?: {
              strict: boolean;
              schema: {
                required: string[];
                properties: {
                  questions: {
                    items: {
                      properties: {
                        sourceChunkIds: {
                          items: { enum: string[] };
                        };
                      };
                    };
                  };
                };
              };
            };
          };
          messages: Array<{ role: string; content: string }>;
        };
        expect(requestBody.model).toBe("openai/gpt-oss-120b");
        expect(requestBody.max_completion_tokens).toBe(20_480);
        expect(requestBody.response_format.type).toBe("json_schema");
        expect(requestBody.response_format.json_schema?.strict).toBe(true);
        expect(
          requestBody.response_format.json_schema?.schema.required,
        ).toContain("questions");
        expect(
          requestBody.response_format.json_schema?.schema.properties.questions
            .items.properties.sourceChunkIds.items.enum,
        ).toEqual([sourceChunkId]);
        expect(requestBody.messages[0]?.content).toContain(
          '"clinical-vignette"',
        );
        expect(requestBody.messages[0]?.content).toContain(
          'a root "questions" array',
        );
        expect(requestBody.messages[0]?.content).toContain(
          '"sourceChunkIds" (an array',
        );
        expect(requestBody.messages[0]?.content).toContain(
          "make the requested answer level explicit",
        );
        expect(requestBody.messages[0]?.content).toContain(
          "clearly ask which layer is absent",
        );

        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    questions: [
                      {
                        type: "clinical-vignette",
                        stem: "Which structure is responsible for filtering blood?",
                        choices: [
                          { id: "A", text: "Glomerulus" },
                          { id: "B", text: "Collecting duct" },
                          { id: "C", text: "Renal pelvis" },
                          { id: "D", text: "Ureter" },
                        ],
                        correct: "A",
                        explanation:
                          "The glomerulus filters plasma into Bowman's space.",
                        distractors: [
                          { choiceId: "B", rationale: "It drains urine." },
                          { choiceId: "C", rationale: "It collects urine." },
                          { choiceId: "D", rationale: "It carries urine." },
                        ],
                        sourceChunkIds: [sourceChunkId],
                      },
                    ],
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      },
    );
    vi.stubGlobal("fetch", fetchMock);
    vi.resetModules();

    const { generateQuestionsWithAi } = await import("../question-generation");
    const result = await generateQuestionsWithAi(createGenerationInput());

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result).toHaveLength(1);
    expect(result?.[0].type).toBe("clinical-vignette");
    expect(result?.[0].distractorNotes.B).toBe("It drains urine.");
    expect(result?.[0].sourceChunkIds).toEqual([sourceChunkId]);
  });

  it("surfaces API errors instead of replacing them with a generic failure", async () => {
    configureGroqTestEnvironment();
    vi.stubGlobal(
      "fetch",
      async () =>
        new Response(
          JSON.stringify({ error: { message: "Model is unavailable." } }),
          { status: 400 },
        ),
    );
    vi.resetModules();

    const { generateQuestionsWithAi } = await import("../question-generation");

    await expect(
      generateQuestionsWithAi(createGenerationInput()),
    ).rejects.toThrow(
      "AI provider request failed (400): Model is unavailable.",
    );
  });

  it("reports the response field that failed schema validation", async () => {
    configureGroqTestEnvironment();
    vi.stubGlobal(
      "fetch",
      async () =>
        new Response(
          JSON.stringify({
            choices: [{ message: { content: JSON.stringify({}) } }],
          }),
          { status: 200 },
        ),
    );
    vi.resetModules();

    const { generateQuestionsWithAi } = await import("../question-generation");

    await expect(
      generateQuestionsWithAi(createGenerationInput()),
    ).rejects.toThrow(/at questions:/);
  });
});
