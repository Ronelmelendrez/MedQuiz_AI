import { z } from "zod";
import { getPublicEnv } from "@/shared/config/env";
import type { QuizConfigFormValue as QuizConfigForm } from "@/features/quiz-generation";
import type { GeneratedQuestion } from "@/features/quiz-generation";

const generationSchema = z.object({
  questions: z
    .array(
      z.object({
        type: z.enum([
          "anatomy",
          "mechanism",
          "disease",
          "pharmacology",
          "clinical-vignette",
        ]),
        stem: z.string().min(20).max(5000),
        choices: z
          .array(
            z.object({
              id: z.enum(["A", "B", "C", "D", "E"]),
              text: z.string().min(1).max(1000),
            }),
          )
          .min(4)
          .max(5),
        correct: z.enum(["A", "B", "C", "D", "E"]),
        explanation: z.string().min(20).max(5000),
        distractorNotes: z.record(z.string(), z.string()),
        subject: z.string().optional(),
        topic: z.string().optional(),
        sourceChunkIds: z.array(z.string().uuid()).min(1),
        referenceAssisted: z.boolean().optional().default(false),
      }),
    )
    .min(1)
    .max(100),
});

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

  const response = await fetch(`${env.AI_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.AI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: env.AI_MODEL,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            'Generate board-style medical exam questions grounded only in the supplied source chunks. Return JSON as {"questions":[...]}. Use sourceChunkIds containing only exact chunk IDs supplied. Material-only mode forbids outside facts. Every distractor needs a rationale. A stem must have one unambiguous best answer.',
        },
        {
          role: "user",
          content: JSON.stringify({
            config: input.config,
            subject: input.subjectName,
            topic: input.topicName,
            sourceChunks: sourcePayload,
            requestedCount: input.config.count,
          }),
        },
      ],
    }),
  });

  if (!response.ok) return null;

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) return null;

  try {
    const parsed = generationSchema.safeParse(JSON.parse(content));
    return parsed.success
      ? (parsed.data.questions as GeneratedQuestion[])
      : null;
  } catch {
    return null;
  }
}
