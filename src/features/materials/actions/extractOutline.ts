"use server";

import { createHash, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Result } from "@/shared/lib/result";
import { createClient } from "@/server/supabase/server";
import {
  extractDocumentText,
  extractOutlineWithAi,
} from "@/server/ai/topic-extraction";
import { analyzePdfVisualPages } from "@/server/ai/visual-analysis";
import {
  applyOcrResults,
  findPdfPagesNeedingOcr,
  type ProcessedSourcePage,
} from "@/server/ocr/page-processing";
import {
  processPdfPages,
  renderPdfVisualPages,
} from "@/server/ocr/worker-client";
import { getPublicEnv } from "@/shared/config/env";
import { buildMaterialIngestionPayload } from "../services/material";
import { outlineFromHeadingText } from "../services/outline";
import type { MaterialOutline } from "../schemas/outline";

const extractInputSchema = z.object({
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
  chunk_set_id: z.string().uuid(),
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

const PAGE_BATCH_SIZE = 50;

function rpcFailureMessage(data: unknown, fallback: string) {
  const parsed = rpcResultSchema.safeParse(data);
  if (!parsed.success) return fallback;
  return parsed.data.ok ? null : parsed.data.message;
}

function rpcErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export async function extractMaterialOutlineAction(
  input: unknown,
): Promise<Result<MaterialOutline>> {
  const parsed = extractInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Invalid material." },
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

  const { data: material, error: materialError } = await supabase
    .from("materials")
    .select(
      "id,content_type,storage_path,byte_size,page_count,active_chunk_set_id",
    )
    .eq("id", parsed.data.materialId)
    .eq("user_id", userId)
    .maybeSingle();

  if (materialError || !material) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Material not found." },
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
          message: "Could not read the material's ingestion job.",
        },
      };
    }

    const needsNewJob =
      !latestJob ||
      latestJob.status === "completed" ||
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
            message: "Could not create a durable ingestion job.",
          },
        };
      }

      const newJobResult = reprocessingJobResultSchema.safeParse(newJobData);
      if (!newJobResult.success) {
        return {
          ok: false,
          error: {
            code: "INTERNAL",
            message: "The ingestion job returned an invalid response.",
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

  if (!jobId) {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "Could not determine the ingestion job.",
      },
    };
  }

  const { data: authorizedJob, error: authorizedJobError } = await supabase
    .from("material_ingestion_jobs")
    .select("id")
    .eq("id", jobId)
    .eq("material_id", material.id)
    .maybeSingle();
  if (authorizedJobError || !authorizedJob) {
    return {
      ok: false,
      error: {
        code: authorizedJobError ? "INTERNAL" : "FORBIDDEN",
        message: authorizedJobError
          ? "Could not verify the ingestion job."
          : "The ingestion job does not belong to this material.",
      },
    };
  }

  const { data: claimData, error: claimError } = await supabase.rpc(
    "claim_material_ingestion_job",
    {
      p_job_id: jobId,
      p_lease_seconds: 300,
    },
  );
  if (claimError) {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "Could not claim the ingestion job.",
      },
    };
  }

  const claimResponse = rpcResultSchema.safeParse(claimData);
  if (!claimResponse.success) {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "The ingestion claim returned an invalid response.",
      },
    };
  }
  if (!claimResponse.data.ok) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message: claimResponse.data.message,
      },
    };
  }

  const claim = claimResultSchema.safeParse(claimResponse.data);
  if (!claim.success) {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "The ingestion claim returned incomplete lease data.",
      },
    };
  }
  if (claim.data.material_id !== material.id || claim.data.job_id !== jobId) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "The ingestion job does not belong to this material.",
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
    const message = rpcFailureMessage(
      data,
      "Could not renew the ingestion lease.",
    );
    if (message) throw new Error(message);
  };

  timer = setInterval(() => {
    if (renewalInProgress || leaseLost) return;
    renewalInProgress = renewLease()
      .catch((error: unknown) => {
        leaseLost = new Error(
          rpcErrorMessage(error, "The ingestion lease could not be renewed."),
        );
      })
      .finally(() => {
        renewalInProgress = null;
      });
  }, 60_000);

  try {
    const { data: downloaded, error: downloadError } = await supabase.storage
      .from("medquiz-materials")
      .download(material.storage_path);

    if (downloadError || !downloaded) {
      throw downloadError ?? new Error("Could not download the uploaded file.");
    }
    if (downloaded.size !== material.byte_size) {
      throw new Error("The stored file size does not match the upload record.");
    }

    const sourceBytes = await downloaded.arrayBuffer();
    const bytes = Buffer.from(sourceBytes);
    const sourceSha256 = createHash("sha256").update(bytes).digest("hex");
    const extracted = await extractDocumentText(
      material.content_type,
      sourceBytes,
    );
    if (extracted.pages.length === 0) {
      throw new Error("No source pages could be extracted from this file.");
    }

    let extractedPages: ProcessedSourcePage[] = extracted.pages;
    let visualPages: number[] = [];
    if (material.content_type === "application/pdf") {
      const pagesNeedingOcr = findPdfPagesNeedingOcr(extracted.pages);
      const processedPdf = await processPdfPages(sourceBytes, pagesNeedingOcr);
      extractedPages = applyOcrResults(extracted.pages, processedPdf.pages);
      visualPages = processedPdf.visualPages;
      const sourcePageNumbers = new Set(
        extracted.pages.flatMap(({ page }) => (page === null ? [] : [page])),
      );
      if (visualPages.some((page) => !sourcePageNumbers.has(page))) {
        throw new Error("The PDF worker returned an unexpected visual page.");
      }
    }

    const pageCount = extracted.pageCount ?? material.page_count;
    const method =
      material.content_type === "application/pdf"
        ? "pdf_text"
        : material.content_type.endsWith("wordprocessingml.document")
          ? "docx_text"
          : "pptx_text";
    const persistContent = async (
      stagedContent: ReturnType<typeof buildMaterialIngestionPayload>,
    ) => {
      for (
        let offset = 0;
        offset < stagedContent.pages.length;
        offset += PAGE_BATCH_SIZE
      ) {
        await renewLease();
        const pageBatch = stagedContent.pages.slice(
          offset,
          offset + PAGE_BATCH_SIZE,
        );
        const firstSourceIndex = offset + 1;
        const lastSourceIndex = offset + pageBatch.length;
        const chunkBatch = stagedContent.chunks.filter(
          (chunk) =>
            chunk.source_index >= firstSourceIndex &&
            chunk.source_index <= lastSourceIndex,
        );
        const { data, error } = await supabase.rpc(
          "persist_material_ingestion_batch",
          {
            p_job_id: claim.data.job_id,
            p_fencing_token: claim.data.fencing_token,
            p_source_sha256: sourceSha256,
            p_pages: pageBatch,
            p_chunks: chunkBatch,
          },
        );
        if (error) throw error;
        const message = rpcFailureMessage(
          data,
          "Could not persist an extracted page batch.",
        );
        if (message) throw new Error(message);
      }
    };

    const initialContent = buildMaterialIngestionPayload(
      extractedPages,
      method,
      [],
    );
    await persistContent(initialContent);

    const visualAnalysisByPage = new Map<number, string | null>();
    let visualAnalysisError: string | null = null;
    for (let offset = 0; offset < visualPages.length; offset += 3) {
      const visualBatch = visualPages.slice(offset, offset + 3);
      try {
        await renewLease();
        const images = await renderPdfVisualPages(sourceBytes, visualBatch);
        const outcomes = await Promise.all(
          images.map(async (image) => {
            try {
              const [result] = await analyzePdfVisualPages([image]);
              if (!result) {
                throw new Error(
                  `Groq visual analysis omitted page ${image.page}.`,
                );
              }
              return {
                ok: true as const,
                expectedPage: image.page,
                result,
              };
            } catch (error) {
              return {
                ok: false as const,
                expectedPage: image.page,
                error: rpcErrorMessage(
                  error,
                  "Groq could not analyze a PDF visual page.",
                ),
              };
            }
          }),
        );
        for (const outcome of outcomes) {
          if (!outcome.ok) {
            visualAnalysisError ??= outcome.error;
            continue;
          }
          visualAnalysisByPage.set(
            outcome.result.page,
            outcome.result.description,
          );
          if (outcome.result.page !== outcome.expectedPage) {
            visualAnalysisError ??=
              "Groq visual analysis returned an unexpected page.";
          }
        }
      } catch (error) {
        visualAnalysisError = rpcErrorMessage(
          error,
          "Groq could not analyze the PDF's visual pages.",
        );
        break;
      }
      if (visualAnalysisError) break;
    }

    const visualModel = getPublicEnv().AI_VISION_MODEL;
    const visualPageSet = new Set(visualPages);
    const visualMetadata = extractedPages.map((page, index) => {
      const isVisualPage = page.page !== null && visualPageSet.has(page.page);
      const analysisSucceeded =
        page.page !== null && visualAnalysisByPage.has(page.page);
      return {
        source_index: index + 1,
        status: !isVisualPage
          ? "not_required"
          : analysisSucceeded
            ? "completed"
            : "failed",
        analysis_text:
          page.page !== null
            ? (visualAnalysisByPage.get(page.page) ?? null)
            : null,
        provider: isVisualPage ? "groq" : null,
        model: isVisualPage ? visualModel : null,
        version: isVisualPage ? 1 : null,
        error:
          isVisualPage && !analysisSucceeded
            ? (
                visualAnalysisError ?? "Visual analysis did not complete."
              ).slice(0, 2000)
            : null,
      };
    });

    for (let offset = 0; offset < visualMetadata.length; offset += 100) {
      await renewLease();
      const { data, error } = await supabase.rpc(
        "persist_material_visual_analysis",
        {
          p_job_id: claim.data.job_id,
          p_fencing_token: claim.data.fencing_token,
          p_results: visualMetadata.slice(offset, offset + 100),
        },
      );
      if (error) throw error;
      const message = rpcFailureMessage(
        data,
        "Could not persist visual analysis results.",
      );
      if (message) throw new Error(message);
    }

    if (visualAnalysisError) {
      throw new Error(visualAnalysisError);
    }

    const reviewedSourcePages = extractedPages.map((page) => ({
      ...page,
      visualAnalysisText:
        page.page === null
          ? null
          : (visualAnalysisByPage.get(page.page) ?? null),
    }));
    const outlineText = reviewedSourcePages
      .map(({ page, text, visualAnalysisText }) => {
        const pageLabel = page ? `[Page ${page}]\n` : "";
        const visualText = visualAnalysisText
          ? `\n\nVisual analysis:\n${visualAnalysisText}`
          : "";
        return `${pageLabel}${text}${visualText}`;
      })
      .join("\n\n");
    const aiItems = await extractOutlineWithAi(outlineText, pageCount);
    const items = aiItems ?? outlineFromHeadingText(outlineText, pageCount);

    if (items.length === 0) {
      throw new Error("No usable text was found to create an outline.");
    }

    const stagedContent = buildMaterialIngestionPayload(
      reviewedSourcePages,
      method,
      items,
    );
    if (stagedContent.chunks.length === 0) {
      throw new Error("No usable text was found to create material chunks.");
    }
    await persistContent(stagedContent);

    const { data: currentSource, error: currentSourceError } =
      await supabase.storage
        .from("medquiz-materials")
        .download(material.storage_path);
    if (currentSourceError || !currentSource) {
      throw new Error(
        "The uploaded file was removed before ingestion completed.",
      );
    }
    if (currentSource.size !== material.byte_size) {
      throw new Error("The uploaded file changed before ingestion completed.");
    }
    const currentSourceHash = createHash("sha256")
      .update(Buffer.from(await currentSource.arrayBuffer()))
      .digest("hex");
    if (currentSourceHash !== sourceSha256) {
      throw new Error("The uploaded file changed before ingestion completed.");
    }

    if (timer) clearInterval(timer);
    timer = null;
    if (renewalInProgress) await renewalInProgress;
    await renewLease();

    const { data: completionData, error: completionError } = await supabase.rpc(
      "complete_material_ingestion_job",
      {
        p_job_id: claim.data.job_id,
        p_fencing_token: claim.data.fencing_token,
        p_page_count: extracted.pageCount,
        p_source_count: extracted.pages.length,
        p_outline_items: items,
      },
    );
    if (completionError) throw completionError;
    const completionMessage = rpcFailureMessage(
      completionData,
      "Could not complete the ingestion job.",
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
        items,
        status: "generated",
      },
    };
  } catch (caughtError) {
    if (timer) clearInterval(timer);
    if (renewalInProgress) await renewalInProgress;
    const message = rpcErrorMessage(
      caughtError,
      "Could not extract the outline.",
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
      ? " The failure could not be recorded and will be recoverable after the lease expires."
      : rpcFailureMessage(
          failureData,
          " The failure could not be recorded and will be recoverable after the lease expires.",
        );
    revalidatePath("/library");
    revalidatePath(`/library/${material.id}`);
    revalidatePath("/subjects/[slug]", "layout");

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
