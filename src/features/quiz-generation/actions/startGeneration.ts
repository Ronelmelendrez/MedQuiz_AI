"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Result } from "@/shared/lib/result";
import { log } from "@/shared/lib/logger";
import { createClient } from "@/server/supabase/server";
import { getPublicEnv } from "@/shared/config/env";
import { generateQuestionsWithAi } from "@/server/ai/question-generation";
import { validateGeneratedQuestion } from "../services/question-validation";
import {
  createGenerationJobRepository,
  insertValidatedQuestionsRepository,
  updateGenerationJobRepository,
} from "../repositories/generationRepository";

const startSchema = z.object({
  configId: z.string().uuid(),
});

export async function startQuizGenerationAction(
  input: unknown,
): Promise<Result<{ jobId: string; questionCount: number }>> {
  const parsed = startSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Invalid quiz configuration." },
    };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) {
    return {
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Please sign in again." },
    };
  }

  const { data: config, error: configError } = await supabase
    .from("quiz_configs")
    .select(
      "id,subject_id,topic_id,difficulty,cognitive_level,format,count,source_mode,vignettes,explanations,source_sections,name",
    )
    .eq("id", parsed.data.configId)
    .eq("user_id", userId)
    .single();

  if (configError || !config) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Quiz configuration not found." },
    };
  }

  const env = getPublicEnv();
  const job = await createGenerationJobRepository(
    userId,
    config.id,
    env.AI_MODEL,
  );

  if (!env.AI_API_KEY) {
    await updateGenerationJobRepository(userId, job.id, {
      status: "failed",
      stage: "Waiting for AI configuration",
      produced: 0,
      validated: 0,
      error: "Set AI_API_KEY to enable question generation.",
    });
    revalidatePath("/generate");
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "AI generation is not configured.",
      },
    };
  }

  try {
    await updateGenerationJobRepository(userId, job.id, {
      status: "running",
      stage: "Retrieving source sections",
      produced: 0,
      validated: 0,
    });

    const sourceSections = config.source_sections as Array<{
      materialId: string;
      title: string;
    }>;

    let chunkQuery = supabase
      .from("material_chunks")
      .select("id,page,content,material_id")
      .limit(30);

    if (sourceSections.length > 0) {
      chunkQuery = chunkQuery.in("material_id", [
        ...new Set(sourceSections.map((section) => section.materialId)),
      ]);
    }

    const { data: chunks, error: chunkError } = await chunkQuery;
    if (chunkError) throw chunkError;

    if (!chunks || chunks.length === 0) {
      throw new Error("No parsed source text is available.");
    }

    const { data: subject } = await supabase
      .from("subjects")
      .select("name")
      .eq("id", config.subject_id)
      .single();

    const { data: topic } = config.topic_id
      ? await supabase
          .from("topics")
          .select("name")
          .eq("id", config.topic_id)
          .single()
      : { data: null };

    await updateGenerationJobRepository(userId, job.id, {
      status: "running",
      stage: "Writing and validating questions",
      produced: 0,
      validated: 0,
    });

    const generated = await generateQuestionsWithAi({
      config: {
        name: config.name ?? "",
        subjectId: config.subject_id,
        topicId: config.topic_id,
        difficulty: config.difficulty,
        cognitiveLevel: config.cognitive_level,
        format: config.format,
        count: config.count,
        sourceMode: config.source_mode,
        vignettes: config.vignettes,
        explanations: config.explanations,
        sourceSections,
      },
      sourceChunks: chunks.map((chunk) => ({
        id: chunk.id,
        page: chunk.page,
        content: chunk.content,
      })),
      subjectName: subject?.name ?? "Medical study",
      topicName: topic?.name ?? "General",
    });

    if (!generated) {
      throw new Error("The AI provider returned an invalid question batch.");
    }

    const validQuestions = generated
      .filter(
        (question) =>
          validateGeneratedQuestion(
            question,
            config.source_mode === "material-only",
            new Set(chunks.map((chunk) => chunk.id)),
          ).valid,
      )
      .slice(0, config.count);

    if (validQuestions.length === 0) {
      throw new Error("No questions passed source and schema validation.");
    }

    await insertValidatedQuestionsRepository(
      job.id,
      validQuestions,
      config.source_mode,
    );

    await updateGenerationJobRepository(userId, job.id, {
      status: "completed",
      stage: "Complete",
      produced: generated.length,
      validated: validQuestions.length,
    });

    revalidatePath("/generate");
    log("info", "generation.completed", {
      jobId: job.id,
      userId,
      produced: validQuestions.length,
    });
    return {
      ok: true,
      value: {
        jobId: job.id,
        questionCount: validQuestions.length,
      },
    };
  } catch (caughtError) {
    await updateGenerationJobRepository(userId, job.id, {
      status: "failed",
      stage: "Generation failed",
      produced: 0,
      validated: 0,
      error:
        caughtError instanceof Error
          ? caughtError.message
          : "Question generation failed.",
    });
    revalidatePath("/generate");
    log("error", "generation.failed", {
      jobId: job.id,
      userId,
      error:
        caughtError instanceof Error
          ? caughtError.message
          : "Question generation failed",
    });
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message:
          caughtError instanceof Error
            ? caughtError.message
            : "Question generation failed.",
      },
    };
  }
}
