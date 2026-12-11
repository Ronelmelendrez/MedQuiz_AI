"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Result } from "@/shared/lib/result";
import {
  createAdminClient,
  hasSupabaseServiceRoleKey,
} from "@/server/supabase/admin";
import { createClient } from "@/server/supabase/server";
import {
  createPrivacyDeletionJobRepository,
  deleteMaterialRecordRepository,
  deleteOwnedMaterialsRepository,
  deleteOwnedQuizConfigsRepository,
  deleteOwnedSubjectsRepository,
  deleteOwnedTopicsRepository,
  getDeletionPreparationRepository,
  getPrivacyDeletionJobRepository,
  hasActivePrivacyDeletionJobRepository,
  redactMaterialQuestionsRepository,
  resetProfileRepository,
  saveDefaultSourceModeRepository,
  toPrivacyDeletionProgress,
  updatePrivacyDeletionJobRepository,
} from "../repositories/settingsRepository";
import type {
  PrivacyDeletionProgress,
  PrivacyDeletionScope,
  SourceMode,
} from "../schemas/settings";

const sourceModeSchema = z.enum(["material-only", "reference-assisted"]);
const savePreferencesSchema = z.object({
  defaultSourceMode: sourceModeSchema,
});
const startDeletionSchema = z.object({
  scope: z.enum(["material", "study_data", "account"]),
  materialId: z.string().uuid().optional(),
  confirmation: z.literal("DELETE"),
});
const deletionJobSchema = z.object({ jobId: z.string().uuid() });
const retryDeletionSchema = z.object({
  jobId: z.string().uuid(),
  confirmation: z.literal("DELETE"),
});

function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "The request could not be completed.";
}

function internalError(error: unknown) {
  return {
    ok: false as const,
    error: { code: "INTERNAL" as const, message: errorMessage(error) },
  };
}

async function getAuthenticatedUser() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error) throw error;

  const userId = data?.claims?.sub;
  if (typeof userId !== "string" || !userId) {
    throw new Error("Please sign in again.");
  }

  return { supabase, userId, claims: data.claims };
}

function hasRecentAuthentication(claims: Record<string, unknown>) {
  const authTime = claims.auth_time;
  if (typeof authTime !== "number" || !Number.isFinite(authTime)) return false;

  const secondsSinceAuth = Date.now() / 1000 - authTime;
  return secondsSinceAuth >= 0 && secondsSinceAuth <= 10 * 60;
}

async function requireRecentAuthentication(claims: Record<string, unknown>) {
  if (!hasRecentAuthentication(claims)) {
    throw new Error(
      "For your security, sign out and sign back in before deleting all study data or your account.",
    );
  }
}

async function markJobFailed(
  userId: string,
  jobId: string,
  message: string,
): Promise<Result<PrivacyDeletionProgress>> {
  try {
    await updatePrivacyDeletionJobRepository(userId, jobId, {
      status: "failed",
      error: message,
    });
  } catch (statusError) {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: `${message} The job status could not be updated: ${errorMessage(statusError)}`,
      },
    };
  }

  try {
    const job = await getPrivacyDeletionJobRepository(userId, jobId);
    return { ok: true, value: toPrivacyDeletionProgress(job) };
  } catch (readError) {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: `${message} The job status could not be read: ${errorMessage(readError)}`,
      },
    };
  }
}

export async function savePreferencesAction(
  input: unknown,
): Promise<Result<null>> {
  const parsed = savePreferencesSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message: "Choose a valid default source mode.",
      },
    };
  }

  try {
    const { userId } = await getAuthenticatedUser();
    const sourceMode: SourceMode = parsed.data.defaultSourceMode;
    await saveDefaultSourceModeRepository(userId, sourceMode);
    revalidatePath("/settings");
    revalidatePath("/generate");
    return { ok: true, value: null };
  } catch (error) {
    return internalError(error);
  }
}

export async function startPrivacyDeletionAction(
  input: unknown,
): Promise<Result<PrivacyDeletionProgress>> {
  const parsed = startDeletionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message: "Type DELETE and provide the requested deletion target.",
      },
    };
  }

  try {
    const { userId, claims } = await getAuthenticatedUser();
    const scope = parsed.data.scope as PrivacyDeletionScope;
    if (scope !== "material") {
      await requireRecentAuthentication(claims as Record<string, unknown>);
    }
    if (scope === "account" && !hasSupabaseServiceRoleKey()) {
      throw new Error(
        "Account deletion is unavailable until SUPABASE_SERVICE_ROLE_KEY is configured on the server.",
      );
    }
    if (scope === "material" && !parsed.data.materialId) {
      throw new Error("Choose a source file to delete.");
    }
    if (scope !== "material" && parsed.data.materialId) {
      throw new Error("A source file is not valid for this deletion action.");
    }
    if (await hasActivePrivacyDeletionJobRepository(userId)) {
      throw new Error(
        "Another deletion job is already in progress. Continue or retry it before starting a new one.",
      );
    }

    const preparation = await getDeletionPreparationRepository(
      userId,
      scope,
      parsed.data.materialId ?? null,
    );
    const job = await createPrivacyDeletionJobRepository({
      userId,
      scope,
      targetMaterialId: parsed.data.materialId ?? null,
      storagePaths: preparation.storagePaths,
      affectedQuestionCount: preparation.affectedQuestionCount,
      summary: preparation.summary,
    });
    revalidatePath("/settings");
    return { ok: true, value: job };
  } catch (error) {
    return internalError(error);
  }
}

export async function advancePrivacyDeletionJobAction(
  input: unknown,
): Promise<Result<PrivacyDeletionProgress>> {
  const parsed = deletionJobSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Invalid deletion job." },
    };
  }

  let userId: string;
  try {
    const auth = await getAuthenticatedUser();
    userId = auth.userId;
  } catch (error) {
    return internalError(error);
  }

  const jobId = parsed.data.jobId;
  try {
    let job = await getPrivacyDeletionJobRepository(userId, jobId);
    if (job.status === "completed") {
      return { ok: true, value: toPrivacyDeletionProgress(job) };
    }
    if (job.status === "failed") {
      return {
        ok: true,
        value: toPrivacyDeletionProgress(job),
      };
    }
    if (job.status === "queued") {
      await updatePrivacyDeletionJobRepository(userId, jobId, {
        status: "running",
        error: null,
      });
      job = await getPrivacyDeletionJobRepository(userId, jobId);
    }

    const supabase = await createClient();
    switch (job.stage) {
      case "delete_storage": {
        const batchSize = 10;
        const paths = job.storage_paths.slice(
          job.file_cursor,
          job.file_cursor + batchSize,
        );
        if (paths.length > 0) {
          const { error } = await supabase.storage
            .from("medquiz-materials")
            .remove(paths);
          if (error) throw error;
        }

        const nextCursor = job.file_cursor + paths.length;
        const nextStage =
          nextCursor >= job.total_files
            ? job.scope === "material"
              ? "redact_material_questions"
              : "delete_configs"
            : "delete_storage";
        await updatePrivacyDeletionJobRepository(userId, jobId, {
          fileCursor: nextCursor,
          filesDeleted: nextCursor,
          stage: nextStage,
          ...(nextCursor >= job.total_files ? { storagePaths: [] } : {}),
        });
        break;
      }
      case "redact_material_questions": {
        const targetId = job.target_material_id;
        if (!targetId)
          throw new Error("The deletion job has no material target.");
        const affectedQuestionCount =
          await redactMaterialQuestionsRepository(targetId);
        await updatePrivacyDeletionJobRepository(userId, jobId, {
          affectedQuestionCount,
          stage: "delete_material",
        });
        break;
      }
      case "delete_material": {
        const targetId = job.target_material_id;
        if (!targetId)
          throw new Error("The deletion job has no material target.");
        await deleteMaterialRecordRepository(userId, targetId);
        await updatePrivacyDeletionJobRepository(userId, jobId, {
          status: "completed",
          stage: "completed",
          storagePaths: [],
          targetMaterialId: null,
          error: null,
        });
        break;
      }
      case "delete_configs":
        await deleteOwnedQuizConfigsRepository(userId);
        await updatePrivacyDeletionJobRepository(userId, jobId, {
          stage: "delete_materials",
        });
        break;
      case "delete_materials":
        await deleteOwnedMaterialsRepository(userId);
        await updatePrivacyDeletionJobRepository(userId, jobId, {
          stage: "delete_topics",
        });
        break;
      case "delete_topics":
        await deleteOwnedTopicsRepository(userId);
        await updatePrivacyDeletionJobRepository(userId, jobId, {
          stage: "delete_subjects",
        });
        break;
      case "delete_subjects":
        await deleteOwnedSubjectsRepository(userId);
        await updatePrivacyDeletionJobRepository(userId, jobId, {
          stage: "reset_profile",
        });
        break;
      case "reset_profile":
        await resetProfileRepository(userId);
        await updatePrivacyDeletionJobRepository(userId, jobId, {
          stage: job.scope === "account" ? "delete_account" : "completed",
          status: job.scope === "account" ? "running" : "completed",
        });
        break;
      case "delete_account": {
        const admin = createAdminClient();
        const { error } = await admin.auth.admin.deleteUser(userId);
        if (error) throw error;
        revalidatePath("/settings");
        return {
          ok: true,
          value: {
            ...toPrivacyDeletionProgress(job),
            status: "completed",
            stage: "completed",
            error: null,
          },
        };
      }
      case "completed":
        await updatePrivacyDeletionJobRepository(userId, jobId, {
          status: "completed",
          error: null,
        });
        break;
    }

    const updatedJob = await getPrivacyDeletionJobRepository(userId, jobId);
    revalidatePath("/settings");
    revalidatePath("/library");
    revalidatePath("/subjects");
    revalidatePath("/dashboard");
    revalidatePath("/history");
    return { ok: true, value: toPrivacyDeletionProgress(updatedJob) };
  } catch (error) {
    return markJobFailed(userId, jobId, errorMessage(error));
  }
}

export async function retryPrivacyDeletionJobAction(
  input: unknown,
): Promise<Result<PrivacyDeletionProgress>> {
  const parsed = retryDeletionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Type DELETE to retry this job." },
    };
  }

  try {
    const { userId, claims } = await getAuthenticatedUser();
    const job = await getPrivacyDeletionJobRepository(
      userId,
      parsed.data.jobId,
    );
    if (job.status !== "failed") {
      throw new Error("Only a failed deletion job can be retried.");
    }
    if (job.scope !== "material") {
      await requireRecentAuthentication(claims as Record<string, unknown>);
    }
    await updatePrivacyDeletionJobRepository(userId, job.id, {
      status: "queued",
      error: null,
    });
    const queuedJob = await getPrivacyDeletionJobRepository(userId, job.id);
    return { ok: true, value: toPrivacyDeletionProgress(queuedJob) };
  } catch (error) {
    return internalError(error);
  }
}
