import { getPublicEnv } from "@/shared/config/env";
import {
  aiQuestionTypeValues,
  generatedQuestionBatchSchema,
  questionChoiceIdValues,
} from "@/features/quiz-generation/server";
import type { QuizConfigFormValue as QuizConfigForm } from "@/features/quiz-generation";
import type { GeneratedQuestion } from "@/features/quiz-generation";
import { buildQuestionGenerationSystemPrompt } from "./prompts/question-generation";
import { applyVersionedQuestionContentCorrections } from "./question-corrections";
import { z } from "zod";

const aiQuestionBatchSchema = z.object({
  questions: z.array(
    z.object({
      type: z.enum(aiQuestionTypeValues),
      answerMode: z.enum(["single", "multiple"]),
      stem: z.string(),
      choices: z.array(
        z.object({
          id: z.enum(questionChoiceIdValues),
          text: z.string(),
        }),
      ),
      correct: z
        .array(z.enum(questionChoiceIdValues))
        .min(1)
        .max(5)
        .refine((ids) => new Set(ids).size === ids.length),
      explanation: z.string(),
      distractors: z.array(
        z.object({
          choiceId: z.enum(questionChoiceIdValues),
          rationale: z.string(),
        }),
      ),
      topic: z.string().trim().min(1).max(120),
      sourceChunkIds: z.array(z.string()),
    }),
  ),
});

const createAiQuestionBatchJsonSchema = (sourceChunkIds: string[]) => ({
  type: "object",
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          type: { type: "string", enum: aiQuestionTypeValues },
          answerMode: { type: "string", enum: ["single", "multiple"] },
          stem: { type: "string" },
          choices: {
            type: "array",
            items: {
              type: "object",
              properties: {
                id: { type: "string", enum: questionChoiceIdValues },
                text: { type: "string" },
              },
              required: ["id", "text"],
              additionalProperties: false,
            },
          },
          correct: {
            type: "array",
            items: { type: "string", enum: questionChoiceIdValues },
          },
          explanation: { type: "string" },
          topic: { type: "string" },
          distractors: {
            type: "array",
            items: {
              type: "object",
              properties: {
                choiceId: { type: "string", enum: questionChoiceIdValues },
                rationale: { type: "string" },
              },
              required: ["choiceId", "rationale"],
              additionalProperties: false,
            },
          },
          sourceChunkIds: {
            type: "array",
            items: { type: "string", enum: sourceChunkIds },
          },
        },
        required: [
          "type",
          "answerMode",
          "stem",
          "choices",
          "correct",
          "explanation",
          "topic",
          "distractors",
          "sourceChunkIds",
        ],
        additionalProperties: false,
      },
    },
  },
  required: ["questions"],
  additionalProperties: false,
});

const maxCompletionTokens = (questionCount: number) =>
  Math.min(65_536, Math.max(16_384, questionCount * 2_048));

export async function generateQuestionsWithAi(input: {
  config: QuizConfigForm;
  sourceChunks: Array<{ id: string; page: number | null; content: string }>;
  subjectName: string;
  topicName: string;
}) {
  const env = getPublicEnv();
  if (!env.AI_API_KEY) return null;

  const sourcePayload = input.sourceChunks.slice(0, 30).map((chunk) => ({
    id: chunk.id,
    page: chunk.page,
    content: chunk.content,
  }));
  const sourceChunkIds = Array.from(
    new Set(sourcePayload.map((chunk) => chunk.id)),
  );
  if (sourceChunkIds.length === 0) {
    throw new Error("No source chunks are available for question generation.");
  }
  const supportsStrictJsonSchema = [
    "openai/gpt-oss-20b",
    "openai/gpt-oss-120b",
  ].includes(env.AI_MODEL);

  const response = await fetch(`${env.AI_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.AI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: env.AI_MODEL,
      temperature: 0.2,
      max_completion_tokens: maxCompletionTokens(input.config.count),
      response_format: supportsStrictJsonSchema
        ? {
            type: "json_schema",
            json_schema: {
              name: "medquiz_question_batch",
              strict: true,
              schema: createAiQuestionBatchJsonSchema(sourceChunkIds),
            },
          }
        : { type: "json_object" },
      messages: [
        {
          role: "system",
          content: buildQuestionGenerationSystemPrompt(input),
        },
        {
          role: "user",
          content: JSON.stringify({
            config: input.config,
            subject: input.subjectName,
            topic: input.config.topicId ? input.topicName : null,
            sourceChunks: sourcePayload,
            requestedCount: input.config.count,
          }),
        },
      ],
    }),
  });

  if (!response.ok) {
    let providerMessage = response.statusText;
    try {
      const payload = (await response.json()) as {
        error?: { message?: unknown };
      };
      if (typeof payload.error?.message === "string") {
        providerMessage = payload.error.message;
      }
    } catch {
      // Keep the HTTP status when the provider does not return JSON.
    }

    throw new Error(
      `AI provider request failed (${response.status}): ${providerMessage}`,
    );
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("AI provider returned an empty response.");
  }

  let responseBody: unknown;
  try {
    responseBody = JSON.parse(content);
  } catch {
    throw new Error("AI provider returned malformed JSON.");
  }

  const aiParsed = aiQuestionBatchSchema.safeParse(responseBody);
  if (!aiParsed.success) {
    const issue = aiParsed.error.issues[0];
    const path = issue?.path.length ? ` at ${issue.path.join(".")}` : "";
    throw new Error(
      `AI provider response did not match the question schema${path}: ${issue?.message ?? "invalid response"}`,
    );
  }

  const normalizedResponse = {
    questions: aiParsed.data.questions.map(({ distractors, ...question }) => ({
      ...question,
      distractorNotes: Object.fromEntries(
        distractors.map(({ choiceId, rationale }) => [choiceId, rationale]),
      ),
    })),
  };
  const parsed = generatedQuestionBatchSchema.safeParse(normalizedResponse);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path.length ? ` at ${issue.path.join(".")}` : "";
    throw new Error(
      `AI provider response did not match the question schema${path}: ${issue?.message ?? "invalid response"}`,
    );
  }

  return applyVersionedQuestionContentCorrections(
    parsed.data.questions as GeneratedQuestion[],
    sourcePayload,
  );
}
