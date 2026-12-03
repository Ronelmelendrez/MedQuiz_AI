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
  cancelGenerationJobRepository,
  createGenerationJobRepository,
  getGenerationJobRepository,
  insertValidatedQuestionsRepository,
  updateGenerationJobRepository,
} from "../repositories/generationRepository";

const configIdSchema = z.object({
  configId: z.string().uuid(),
});
const jobIdSchema = z.object({
  jobId: z.string().uuid(),
});

const generationJobSchema = z.object({
  id: z.string().uuid(),
  config_id: z.string().uuid(),
  status: z.enum(["queued", "running", "completed", "failed", "cancelled"]),
  stage: z.string(),
  produced: z.number(),
  validated: z.number(),
  error: z.string().nullable(),
});

type GenerationJob = z.infer<typeof generationJobSchema>;

function toGenerationJobProgress(job: GenerationJob) {
  return {
    jobId: job.id,
    configId: job.config_id,
    status: job.status,
    stage: job.stage,
    produced: job.produced,
    validated: job.validated,
    error: job.error,
  };
}

async function getAuthenticatedClient() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;
  return { supabase, userId };
}

async function getOwnedConfig(configId: string, userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("quiz_configs")
    .select(
      "id,subject_id,topic_id,difficulty,cognitive_level,format,count,source_mode,vignettes,explanations,source_sections,name",
    )
    .eq("id", configId)
    .eq("user_id", userId)
    .single();

  if (error) throw error;
  return data;
}

async function isGenerationCancelled(userId: string, jobId: string) {
  const job = generationJobSchema.parse(
    await getGenerationJobRepository(userId, jobId),
  );
  return job.status === "cancelled";
}

class GenerationCancelledError extends Error {
  constructor() {
    super("Generation was cancelled.");
    this.name = "GenerationCancelledError";
  }
}

async function processGenerationJob(
  userId: string,
  job: GenerationJob,
  config: Awaited<ReturnType<typeof getOwnedConfig>>,
) {
  const supabase = await createClient();
  const env = getPublicEnv();

  if (!env.AI_API_KEY) {
    await updateGenerationJobRepository(userId, job.id, {
      status: "failed",
      stage: "Waiting for AI configuration",
      produced: 0,
      validated: 0,
      error: "Set AI_API_KEY to enable question generation.",
    });
    return {
      ok: false as const,
      error: {
        code: "INTERNAL" as const,
        message: "AI generation is not configured.",
      },
    };
  }

  try {
    if (await isGenerationCancelled(userId, job.id)) {
      throw new GenerationCancelledError();
    }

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

    if (await isGenerationCancelled(userId, job.id)) {
      throw new GenerationCancelledError();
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
      stage: "Writing questions",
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

    await updateGenerationJobRepository(userId, job.id, {
      status: "running",
      stage: "Validating questions",
      produced: generated.length,
      validated: 0,
    });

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

    if (await isGenerationCancelled(userId, job.id)) {
      throw new GenerationCancelledError();
    }

    await updateGenerationJobRepository(userId, job.id, {
      status: "running",
      stage: "Saving validated questions",
      produced: generated.length,
      validated: validQuestions.length,
    });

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
      ok: true as const,
      value: {
        jobId: job.id,
        questionCount: validQuestions.length,
      },
    };
  } catch (caughtError) {
    const currentJob = await getGenerationJobRepository(userId, job.id);
    const cancelled =
      caughtError instanceof GenerationCancelledError ||
      currentJob.status === "cancelled";

    if (cancelled) {
      await updateGenerationJobRepository(userId, job.id, {
        status: "cancelled",
        stage: "Cancelled by user",
        produced: currentJob.produced,
        validated: currentJob.validated,
      });
      revalidatePath("/generate");
      return {
        ok: false as const,
        error: {
          code: "VALIDATION" as const,
          message: "Generation was cancelled.",
        },
      };
    }

    const message =
      caughtError instanceof Error
        ? caughtError.message
        : "Question generation failed.";
    await updateGenerationJobRepository(userId, job.id, {
      status: "failed",
      stage: "Generation failed",
      produced: currentJob.produced,
      validated: currentJob.validated,
      error: message,
    });
    revalidatePath("/generate");
    log("error", "generation.failed", {
      jobId: job.id,
      userId,
      error: message,
    });
    return {
      ok: false as const,
      error: {
        code: "INTERNAL" as const,
        message,
      },
    };
  }
}

export async function createQuizGenerationJobAction(
  input: unknown,
): Promise<Result<{ jobId: string }>> {
  const parsed = configIdSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Invalid quiz configuration." },
    };
  }

  const auth = await getAuthenticatedClient();
  if (!auth) {
    return {
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Please sign in again." },
    };
  }

  try {
    const config = await getOwnedConfig(parsed.data.configId, auth.userId);
    const env = getPublicEnv();
    const job = await createGenerationJobRepository(
      auth.userId,
      config.id,
      env.AI_MODEL,
    );
    revalidatePath("/generate");
    return { ok: true, value: { jobId: job.id } };
  } catch {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "Could not start quiz generation.",
      },
    };
  }
}

export async function processQuizGenerationJobAction(
  input: unknown,
): Promise<Result<{ jobId: string; questionCount: number }>> {
  const parsed = jobIdSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Invalid generation job." },
    };
  }

  const auth = await getAuthenticatedClient();
  if (!auth) {
    return {
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Please sign in again." },
    };
  }

  try {
    const job = generationJobSchema.parse(
      await getGenerationJobRepository(auth.userId, parsed.data.jobId),
    );
    if (job.status === "cancelled") {
      return {
        ok: false,
        error: { code: "VALIDATION", message: "Generation was cancelled." },
      };
    }
    if (job.status !== "queued") {
      return {
        ok: false,
        error: {
          code: "VALIDATION",
          message: "This generation job is no longer queued.",
        },
      };
    }

    const config = await getOwnedConfig(job.config_id, auth.userId);
    return await processGenerationJob(auth.userId, job, config);
  } catch {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "Could not process this generation job.",
      },
    };
  }
}

export async function getQuizGenerationProgressAction(
  input: unknown,
): Promise<Result<ReturnType<typeof toGenerationJobProgress>>> {
  const parsed = jobIdSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Invalid generation job." },
    };
  }

  const auth = await getAuthenticatedClient();
  if (!auth) {
    return {
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Please sign in again." },
    };
  }

  try {
    const job = generationJobSchema.parse(
      await getGenerationJobRepository(auth.userId, parsed.data.jobId),
    );
    return { ok: true, value: toGenerationJobProgress(job) };
  } catch {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Generation job not found." },
    };
  }
}

export async function cancelQuizGenerationAction(
  input: unknown,
): Promise<Result<ReturnType<typeof toGenerationJobProgress>>> {
  const parsed = jobIdSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Invalid generation job." },
    };
  }

  const auth = await getAuthenticatedClient();
  if (!auth) {
    return {
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Please sign in again." },
    };
  }

  try {
    const row = await cancelGenerationJobRepository(
      auth.userId,
      parsed.data.jobId,
    );
    if (!row) {
      return {
        ok: false,
        error: { code: "NOT_FOUND", message: "Generation job not found." },
      };
    }
    const job = generationJobSchema.parse(row);
    if (job.status !== "cancelled") {
      return {
        ok: false,
        error: {
          code: "VALIDATION",
          message: "This generation job can no longer be cancelled.",
        },
      };
    }
    revalidatePath("/generate");
    return { ok: true, value: toGenerationJobProgress(job) };
  } catch {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "Could not cancel quiz generation.",
      },
    };
  }
}

export async function startQuizGenerationAction(
  input: unknown,
): Promise<Result<{ jobId: string; questionCount: number }>> {
  const created = await createQuizGenerationJobAction(input);
  if (!created.ok) return created;
  return processQuizGenerationJobAction(created.value);
}
