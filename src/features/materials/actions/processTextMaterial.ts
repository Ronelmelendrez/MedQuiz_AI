"use server";

import { createHash, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Result } from "@/shared/lib/result";
import { createClient } from "@/server/supabase/server";
import { extractOutlineWithAi } from "@/server/ai/topic-extraction";
import { outlineFromHeadingText } from "../services/outline";
import {
  buildNotRequiredVisualAnalysisResults,
  buildMaterialIngestionPayload,
  splitTextIntoVirtualPages,
} from "../services/material";
import type { MaterialOutline } from "../schemas/outline";

const processTextInputSchema = z.object({
  materialId: z.string().uuid(),
  jobId: z.string().uuid().optional(),
});

const rpcResultSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true) }).passthrough(),
  z
    .object({
      ok: z.literal(false),
      code: z.string(),
      message: z.string(),
    })
    .passthrough(),
]);

const claimResultSchema = z.object({
  ok: z.literal(true),
  job_id: z.string().uuid(),
  material_id: z.string().uuid(),
  fencing_token: z.number().int().positive(),
});

const reprocessingJobResultSchema = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    material_id: z.string().uuid(),
    job_id: z.string().uuid(),
  }),
  z.object({
    ok: z.literal(false),
    code: z.string(),
    message: z.string(),
  }),
]);

function rpcFailureMessage(data: unknown, fallback: string) {
  const parsed = rpcResultSchema.safeParse(data);
  if (!parsed.success) return fallback;
  return parsed.data.ok ? null : parsed.data.message;
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export async function processTextMaterialAction(
  input: unknown,
): Promise<Result<MaterialOutline>> {
  const parsed = processTextInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Invalid text material." },
    };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (typeof userId !== "string") {
    return {
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Please sign in again." },
    };
  }

  const { data: featureFlag, error: featureFlagError } = await supabase
    .from("app_feature_flags")
    .select("enabled")
    .eq("key", "paste_text_materials")
    .maybeSingle();
  if (featureFlagError) {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "Could not verify whether pasted materials are enabled.",
      },
    };
  }
  if (!featureFlag?.enabled) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message: "Pasted text materials are temporarily unavailable.",
      },
    };
  }

  const { data: material, error: materialError } = await supabase
    .from("materials")
    .select("id,source_type,raw_text,source_sha256,active_chunk_set_id")
    .eq("id", parsed.data.materialId)
    .eq("user_id", userId)
    .maybeSingle();
  if (materialError || !material || material.source_type !== "text") {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Pasted material not found." },
    };
  }
  if (!material.raw_text || !material.source_sha256) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message: "The pasted material has no saved source text.",
      },
    };
  }

  const sourceSha256 = createHash("sha256")
    .update(material.raw_text, "utf8")
    .digest("hex");
  if (sourceSha256 !== material.source_sha256) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message: "The saved text changed. Save it again before processing.",
      },
    };
  }

  let jobId = parsed.data.jobId;
  if (!jobId) {
    const { data: latestJob, error: latestJobError } = await supabase
      .from("material_ingestion_jobs")
      .select("id,status,attempt_count,max_attempts,lease_expires_at")
      .eq("material_id", material.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (latestJobError) {
      return {
        ok: false,
        error: {
          code: "INTERNAL",
          message: "Could not read the text material's ingestion job.",
        },
      };
    }

    if (!latestJob || latestJob.status === "completed") {
      return {
        ok: false,
        error: {
          code: "VALIDATION",
          message:
            "This text revision is already processed. Edit it from the review screen to create a new revision.",
        },
      };
    }

    const needsNewJob =
      latestJob.status === "cancelled" ||
      (latestJob.status === "failed" &&
        latestJob.attempt_count >= latestJob.max_attempts) ||
      (latestJob.status === "processing" &&
        latestJob.attempt_count >= latestJob.max_attempts &&
        latestJob.lease_expires_at !== null &&
        new Date(latestJob.lease_expires_at).getTime() <= Date.now());
    if (needsNewJob) {
      const { data: newJobData, error: newJobError } = await supabase.rpc(
        "create_material_reprocessing_job",
        {
          p_material_id: material.id,
          p_request_id: randomUUID(),
        },
      );
      if (newJobError) {
        return {
          ok: false,
          error: {
            code: "INTERNAL",
            message: "Could not create a replacement text ingestion job.",
          },
        };
      }

      const newJobResult = reprocessingJobResultSchema.safeParse(newJobData);
      if (!newJobResult.success) {
        return {
          ok: false,
          error: {
            code: "INTERNAL",
            message: "The replacement text job returned an invalid response.",
          },
        };
      }
      if (!newJobResult.data.ok) {
        return {
          ok: false,
          error: {
            code:
              newJobResult.data.code === "NOT_FOUND"
                ? "NOT_FOUND"
                : "VALIDATION",
            message: newJobResult.data.message,
          },
        };
      }
      jobId = newJobResult.data.job_id;
    } else {
      jobId = latestJob.id;
    }
  }

  const { data: ownedJob, error: jobError } = await supabase
    .from("material_ingestion_jobs")
    .select("id")
    .eq("id", jobId)
    .eq("material_id", material.id)
    .maybeSingle();
  if (jobError || !ownedJob) {
    return {
      ok: false,
      error: {
        code: jobError ? "INTERNAL" : "FORBIDDEN",
        message: jobError
          ? "Could not verify the text ingestion job."
          : "The ingestion job does not belong to this material.",
      },
    };
  }

  const { data: claimData, error: claimError } = await supabase.rpc(
    "claim_material_ingestion_job",
    { p_job_id: jobId, p_lease_seconds: 300 },
  );
  if (claimError) {
    return {
      ok: false,
      error: { code: "INTERNAL", message: "Could not claim the text job." },
    };
  }

  const claimResponse = rpcResultSchema.safeParse(claimData);
  if (!claimResponse.success) {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "The text ingestion claim returned an invalid response.",
      },
    };
  }
  if (!claimResponse.data.ok) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: claimResponse.data.message },
    };
  }
  const claim = claimResultSchema.safeParse(claimResponse.data);
  if (
    !claim.success ||
    claim.data.material_id !== material.id ||
    claim.data.job_id !== jobId
  ) {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "The text ingestion claim returned invalid lease data.",
      },
    };
  }

  let leaseLost: Error | null = null;
  let renewalInProgress: Promise<void> | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  const renewLease = async () => {
    if (leaseLost) throw leaseLost;
    const { data, error } = await supabase.rpc(
      "renew_material_ingestion_lease",
      {
        p_job_id: claim.data.job_id,
        p_fencing_token: claim.data.fencing_token,
        p_lease_seconds: 300,
      },
    );
    if (error) throw error;
    const message = rpcFailureMessage(data, "Could not renew the text job.");
    if (message) throw new Error(message);
  };

  timer = setInterval(() => {
    if (renewalInProgress || leaseLost) return;
    renewalInProgress = renewLease()
      .catch((error: unknown) => {
        leaseLost = new Error(
          getErrorMessage(error, "The text ingestion lease was lost."),
        );
      })
      .finally(() => {
        renewalInProgress = null;
      });
  }, 60_000);

  try {
    const virtualPages = splitTextIntoVirtualPages(material.raw_text);
    if (virtualPages.length === 0) {
      throw new Error("No usable text was found to create material chunks.");
    }
    const pageInput = virtualPages.map((text) => ({ page: null, text }));
    const outlineText = virtualPages
      .map((text, index) => `[Section ${index + 1}]\n${text}`)
      .join("\n\n");
    const aiItems = await extractOutlineWithAi(outlineText, null);
    const outlineItems = (
      aiItems ?? outlineFromHeadingText(outlineText, null)
    ).map((item) => ({
      ...item,
      startPage: null,
      endPage: null,
    }));

    if (outlineItems.length === 0) {
      throw new Error("No usable text was found to create an outline.");
    }

    const stagedContent = buildMaterialIngestionPayload(
      pageInput,
      "docx_text",
      outlineItems,
    );
    if (stagedContent.chunks.length === 0) {
      throw new Error("No usable text was found to create material chunks.");
    }

    await renewLease();
    const { data: persistData, error: persistError } = await supabase.rpc(
      "persist_material_ingestion_batch",
      {
        p_job_id: claim.data.job_id,
        p_fencing_token: claim.data.fencing_token,
        p_source_sha256: sourceSha256,
        p_pages: stagedContent.pages,
        p_chunks: stagedContent.chunks,
      },
    );
    if (persistError) throw persistError;
    const persistMessage = rpcFailureMessage(
      persistData,
      "Could not persist pasted text pages and chunks.",
    );
    if (persistMessage) throw new Error(persistMessage);

    await renewLease();
    const { data: visualAnalysisData, error: visualAnalysisError } =
      await supabase.rpc("persist_material_visual_analysis", {
        p_job_id: claim.data.job_id,
        p_fencing_token: claim.data.fencing_token,
        p_results: buildNotRequiredVisualAnalysisResults(
          stagedContent.pages.map((page) => page.source_index),
        ),
      });
    if (visualAnalysisError) throw visualAnalysisError;
    const visualAnalysisMessage = rpcFailureMessage(
      visualAnalysisData,
      "Could not mark pasted-text pages as not requiring visual analysis.",
    );
    if (visualAnalysisMessage) throw new Error(visualAnalysisMessage);

    if (timer) clearInterval(timer);
    timer = null;
    if (renewalInProgress) await renewalInProgress;
    await renewLease();

    const { data: completionData, error: completionError } = await supabase.rpc(
      "complete_material_ingestion_job",
      {
        p_job_id: claim.data.job_id,
        p_fencing_token: claim.data.fencing_token,
        p_page_count: null,
        p_source_count: stagedContent.pages.length,
        p_outline_items: outlineItems,
      },
    );
    if (completionError) throw completionError;
    const completionMessage = rpcFailureMessage(
      completionData,
      "Could not complete text ingestion.",
    );
    if (completionMessage) throw new Error(completionMessage);

    revalidatePath("/library");
    revalidatePath(`/library/${material.id}`);
    revalidatePath("/subjects/[slug]", "layout");
    revalidatePath("/generate");
    return {
      ok: true,
      value: {
        id: randomUUID(),
        materialId: material.id,
        items: outlineItems,
        status: "generated",
      },
    };
  } catch (caughtError) {
    if (timer) clearInterval(timer);
    if (renewalInProgress) await renewalInProgress;
    const message = getErrorMessage(
      caughtError,
      "Could not process the pasted text.",
    );
    const { data: failureData, error: failureError } = await supabase.rpc(
      "fail_material_ingestion_attempt",
      {
        p_job_id: claim.data.job_id,
        p_fencing_token: claim.data.fencing_token,
        p_error_code: leaseLost ? "LEASE_LOST" : "INGESTION_FAILED",
        p_error_message: message,
      },
    );
    const failureMessage = failureError
      ? " The failure could not be recorded and can be retried after the lease expires."
      : rpcFailureMessage(
          failureData,
          " The failure could not be recorded and can be retried after the lease expires.",
        );
    revalidatePath("/library");
    revalidatePath(`/library/${material.id}`);
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: `${message}${failureMessage ? ` ${failureMessage}` : ""}`,
      },
    };
  } finally {
    if (timer) clearInterval(timer);
  }
}
