"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { AppError, Result } from "@/shared/lib/result";
import { log } from "@/shared/lib/logger";
import { createClient } from "@/server/supabase/server";
import { getPublicEnv } from "@/shared/config/env";
import { generateQuestionsWithAi } from "@/server/ai/question-generation";
import { parseOutline, type OutlineItem } from "@/features/materials";
import {
  validateGeneratedQuestion,
  validateGeneratedQuestionBatch,
} from "../services/question-validation";
import {
  filterChunksToActiveSets,
  filterChunksToSourceScope,
} from "../services/source-retrieval";
import { sourceSectionSchema } from "../schemas/quiz-config";
import type { SourceChunk } from "../services/source-retrieval";
import { getApprovedMaterialSourcesRepository } from "../repositories/materialReadinessRepository";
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

async function verifyApprovedSourceSnapshot(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  activeChunkSetIds: ReadonlyMap<string, string>,
) {
  const currentSources = await getApprovedMaterialSourcesRepository(
    supabase,
    userId,
    [...activeChunkSetIds.keys()],
  );
  if (!currentSources.ok) {
    throw new Error(currentSources.error.message);
  }

  for (const [materialId, chunkSetId] of activeChunkSetIds) {
    if (currentSources.value.get(materialId)?.activeChunkSetId !== chunkSetId) {
      throw new Error(
        "A selected material changed during generation. Please try again.",
      );
    }
  }
}

class GenerationCancelledError extends Error {
  constructor() {
    super("Generation was cancelled.");
    this.name = "GenerationCancelledError";
  }
}

class AtomicGenerationInsertError extends Error {
  constructor(readonly appError: AppError) {
    super(appError.message);
    this.name = "AtomicGenerationInsertError";
  }
}

function getGenerationErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === "string" && error.trim()) return error;
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string" &&
    error.message.trim()
  ) {
    return error.message;
  }
  return "Question generation failed.";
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

    const parsedSourceSections = z
      .array(sourceSectionSchema)
      .max(100)
      .safeParse(config.source_sections);
    if (!parsedSourceSections.success) {
      throw new Error("The saved source selection is invalid.");
    }
    const sourceSections = parsedSourceSections.data;
    if (sourceSections.length === 0) {
      throw new Error("Select a study material before generating.");
    }

    const sourceMaterialIds = [
      ...new Set(sourceSections.map((section) => section.materialId)),
    ];
    const approvedSources = await getApprovedMaterialSourcesRepository(
      supabase,
      userId,
      sourceMaterialIds,
    );
    if (!approvedSources.ok) {
      throw new Error(approvedSources.error.message);
    }
    if (
      [...approvedSources.value.values()].some(
        (material) =>
          material.subjectId !== config.subject_id ||
          (config.topic_id !== null && material.topicId !== config.topic_id),
      )
    ) {
      throw new Error(
        "A selected material no longer belongs to this quiz configuration.",
      );
    }

    const activeChunkSetIds = new Map(
      [...approvedSources.value.values()].map((material) => [
        material.id,
        material.activeChunkSetId,
      ]),
    );
    const sourceChunks: SourceChunk[] = [];
    const sourceOutlines = new Map<string, OutlineItem[]>();

    for (const materialId of sourceMaterialIds) {
      const material = approvedSources.value.get(materialId);
      if (!material) {
        throw new Error("One or more selected materials are not available.");
      }

      const materialScopes = sourceSections.filter(
        (section) => section.materialId === materialId,
      );
      const hasPageRange = materialScopes.some(
        (section) =>
          section.pageRangeStart !== null || section.pageRangeEnd !== null,
      );
      if (hasPageRange && material.pageCount === null) {
        throw new Error("Page ranges are not available for this material.");
      }
      if (material.pageCount !== null) {
        const pageCount = material.pageCount;
        if (
          materialScopes.some(
            (section) =>
              (section.pageRangeStart ?? 1) > pageCount ||
              (section.pageRangeEnd ?? pageCount) > pageCount,
          )
        ) {
          throw new Error("Page range exceeds the material's page count.");
        }
      }
      const sectionSelection = sourceSections.find(
        (section) =>
          section.materialId === materialId && section.scope === "section",
      );
      if (sectionSelection) {
        const { data: outline, error: outlineError } = await supabase
          .from("material_outlines")
          .select("items,status")
          .eq("material_id", materialId)
          .eq("user_id", userId)
          .maybeSingle();

        if (outlineError) throw outlineError;
        const parsedOutline = outline
          ? parseOutline({ items: outline.items })
          : null;
        if (outline?.status !== "confirmed" || !parsedOutline?.success) {
          throw new Error("The selected section is no longer available.");
        }
        sourceOutlines.set(materialId, parsedOutline.data.items);
      }

      for (let offset = 0; ; offset += 1000) {
        const { data, error: chunkError } = await supabase
          .from("material_chunks")
          .select(
            "id,page,content,material_id,chunk_index,section_id,chunk_set_id",
          )
          .eq("material_id", materialId)
          .eq("chunk_set_id", material.activeChunkSetId)
          .order("chunk_index", { ascending: true })
          .range(offset, offset + 999);

        if (chunkError) throw chunkError;
        const pageChunks = data ?? [];
        sourceChunks.push(...pageChunks);
        if (pageChunks.length < 1000) break;
      }
    }

    await verifyApprovedSourceSnapshot(supabase, userId, activeChunkSetIds);

    const activeSourceChunks = filterChunksToActiveSets(
      sourceChunks,
      activeChunkSetIds,
    );
    const filteredSources = filterChunksToSourceScope(
      activeSourceChunks,
      sourceSections,
      sourceOutlines,
    );
    if (!filteredSources.ok) throw new Error(filteredSources.error);
    const chunks = filteredSources.chunks;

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

    const batchValidation = validateGeneratedQuestionBatch(generated, {
      format: config.format,
      count: config.count,
    });
    if (!batchValidation.valid) {
      throw new Error(
        batchValidation.reason ??
          "Generated questions do not match the quiz format.",
      );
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

    if (validQuestions.length !== config.count) {
      throw new Error(
        "One or more generated questions failed source and schema validation.",
      );
    }

    await verifyApprovedSourceSnapshot(supabase, userId, activeChunkSetIds);

    if (await isGenerationCancelled(userId, job.id)) {
      throw new GenerationCancelledError();
    }

    await updateGenerationJobRepository(userId, job.id, {
      status: "running",
      stage: "Saving validated questions",
      produced: generated.length,
      validated: validQuestions.length,
    });

    const insertResult = await insertValidatedQuestionsRepository(
      job.id,
      validQuestions,
      activeChunkSetIds,
    );
    if (!insertResult.ok) {
      throw new AtomicGenerationInsertError(insertResult.error);
    }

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

    const message = getGenerationErrorMessage(caughtError);
    const appError =
      caughtError instanceof AtomicGenerationInsertError
        ? caughtError.appError
        : { code: "INTERNAL" as const, message };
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
      error: appError,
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
    const parsedSourceSections = z
      .array(sourceSectionSchema)
      .max(100)
      .safeParse(config.source_sections);
    if (!parsedSourceSections.success) {
      return {
        ok: false,
        error: {
          code: "VALIDATION",
          message: "The saved source selection is invalid.",
        },
      };
    }
    if (parsedSourceSections.data.length === 0) {
      return {
        ok: false,
        error: {
          code: "VALIDATION",
          message: "Select a study material before generating.",
        },
      };
    }

    const approvedSources = await getApprovedMaterialSourcesRepository(
      auth.supabase,
      auth.userId,
      [
        ...new Set(
          parsedSourceSections.data.map((section) => section.materialId),
        ),
      ],
    );
    if (!approvedSources.ok) {
      return { ok: false, error: approvedSources.error };
    }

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
