import { getPublicEnv } from "@/shared/config/env";
import {
  aiQuestionTypeValues,
  generatedQuestionBatchSchema,
  questionChoiceIdValues,
} from "@/features/quiz-generation/server";
import type { QuizConfigFormValue as QuizConfigForm } from "@/features/quiz-generation";
import type { GeneratedQuestion } from "@/features/quiz-generation";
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
  const mixedCounts = {
    standard: (input.config.count * 2) / 5,
    multiple: input.config.count / 5,
    situational: (input.config.count * 2) / 5,
  };
  const topicInstructions = input.config.topicId
    ? `The selected subject is "${input.subjectName}" and the specific topic is "${input.topicName}". Use that topic as the grounding focus; label subtopics specifically when appropriate.`
    : `The selected subject is "${input.subjectName}". Derive specific topic labels from the supplied source chunks and use consistent labels for related questions.`;
  const formatInstructions =
    input.config.format === "situational"
      ? `Generate exactly ${input.config.count} situational clinical-vignette questions. Every item must use type "clinical-vignette", answerMode "single", and exactly one correct choice. Write a concise, realistic patient scenario (for example, fatigue or bleeding only when supported by the source) and base the answer on supplied source chunks. When stored visual-analysis descriptions are present in those chunks, use their details; never claim an image feature not described by the source.`
      : input.config.format === "mixed"
        ? `Generate exactly ${input.config.count} questions with this distribution: ${mixedCounts.standard} standard recall questions using type "single-best-answer" and answerMode "single"; ${mixedCounts.multiple} multiple-answer questions using type "multiple-answer" and answerMode "multiple" with at least two correct choices; and ${mixedCounts.situational} situational clinical-vignette questions using type "clinical-vignette" and answerMode "single". Base all questions on the supplied source chunks; use stored visual-analysis descriptions in those chunks for situational questions when available.`
        : input.config.format === "multiple-answer"
          ? `Generate exactly ${input.config.count} multiple-answer questions. Every item must use type "multiple-answer", answerMode "multiple", and have at least two correct choices. Do not write clinical vignettes or patient scenarios.`
          : `Generate exactly ${input.config.count} single-best-answer questions. Every item must use type "single-best-answer", answerMode "single", and exactly one correct choice. Do not write clinical vignettes or patient scenarios.`;
  const imageAnalysisInstructions =
    input.config.format === "situational" || input.config.format === "mixed"
      ? [
          "INSTRUCTION FOR IMAGE ANALYSIS:",
          "PDF page images are analyzed during material ingestion; this request receives approved text chunks and stored visual-analysis descriptions, not raw images.",
          "For every clinical-vignette question, use visual evidence only when a supplied chunk explicitly describes it, and connect that described feature to the clinical reasoning being tested.",
          "Do not invent cell shapes, stains, graph trends, labels, diagnoses, or other visual findings. If no relevant visual description is available, still generate the required clinical vignette from the supplied text and do not refer to an image or visual finding.",
          "Cite the exact supplied sourceChunkIds that support the question, including visual descriptions when used.",
        ]
      : [];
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
          content: [
            `Generate ${input.config.count} board-style medical exam questions for subject "${input.subjectName}".`,
            topicInstructions,
            "Ground every question only in the supplied approved text chunks and any visual-analysis descriptions included in those chunks. Page images are not attached to this quiz-generation request; use stored visual descriptions when present, and never invent visual findings.",
            "Ground all content in the supplied source chunks; do not rely on unsupported assumptions.",
            'Return only one JSON object with a root "questions" array containing the requested number of questions. Do not add a wrapper, markdown, or prose.',
            'Every question must include "type", "answerMode" ("single" or "multiple"), "stem", "choices" (an array of 4 or 5 objects with "id" and "text"), "correct" (an array of choice IDs), "explanation", "distractors" (an array of objects with "choiceId" and "rationale" for each incorrect choice), and "sourceChunkIds" (an array of exact supplied chunk IDs).',
            'Each "type" must exactly match the question format: "single-best-answer", "multiple-answer", or "clinical-vignette". Do not use labels, synonyms, or other values.',
            'Use "answerMode": "single" for one correct choice and "multiple" for select-all-that-apply questions; it must agree with "type". For Mixed, use "clinical-vignette" only for the situational portion.',
            'Every question must include a concise, specific "topic" label derived from the content. When a topic is selected, use it when appropriate but prefer accurate subtopics; otherwise, derive consistent labels from the source chunks. Never use generic labels such as "General" or "Uncategorized".',
            "Keep explanations and distractor rationales concise.",
            "Use the narrowest structure the source attributes a function to, and make the requested answer level explicit; if asking for a containing layer, say that it contains the named structure.",
            "When the source links a vessel type to a process and separately notes an absent layer, state those facts separately and clearly ask which layer is absent.",
            formatInstructions,
            ...imageAnalysisInstructions,
            "Material-only mode forbids outside facts. Single-answer questions must have one unambiguous best answer; multiple-answer stems must clearly say to select all that apply and have unambiguous correct choices.",
          ].join(" "),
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
