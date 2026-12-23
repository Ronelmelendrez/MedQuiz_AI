"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Result } from "@/shared/lib/result";
import { createClient } from "@/server/supabase/server";
import { parseOutline } from "../services/outline";
import { buildMaterialIngestionPayload } from "../services/material";
import type { MaterialPageReviewStatus } from "../schemas/material";

const reviewPageInputSchema = z.object({
  materialId: z.string().uuid(),
  pageId: z.string().uuid(),
  correctedText: z.string().max(250000),
  reviewStatus: z.enum(["pending", "needs_correction", "approved"]),
});

const reviewPageRpcResultSchema = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    page_id: z.string().uuid(),
    review_status: z.enum(["pending", "needs_correction", "approved"]),
    revision_created: z.boolean(),
    activated: z.boolean(),
    material_review_status: z.enum(["pending", "needs_correction", "approved"]),
  }),
  z.object({
    ok: z.literal(false),
    code: z.enum(["UNAUTHENTICATED", "NOT_FOUND", "VALIDATION"]),
    message: z.string(),
  }),
]);

type ReviewPageResult = {
  pageId: string;
  reviewStatus: MaterialPageReviewStatus;
  revisionCreated: boolean;
  activated: boolean;
  materialReviewStatus: MaterialPageReviewStatus;
};

function getExtractionMethod(contentType: string) {
  if (contentType === "text/plain") return "docx_text";
  if (contentType === "application/pdf") return "pdf_text";
  if (
    contentType ===
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return "docx_text";
  }
  return "pptx_text";
}

export async function reviewMaterialPageAction(
  input: unknown,
): Promise<Result<ReviewPageResult>> {
  const parsed = reviewPageInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message: "Invalid page review data.",
      },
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
    .select("id,content_type,active_chunk_set_id,active_ingestion_job_id")
    .eq("id", parsed.data.materialId)
    .eq("user_id", userId)
    .maybeSingle();

  if (materialError || !material) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Material not found." },
    };
  }

  const { data: page, error: pageError } = await supabase
    .from("material_pages")
    .select(
      "id,ingestion_job_id,source_index,page_number,extraction_status,extraction_method,original_text,corrected_text,confidence,visual_analysis_status,visual_analysis_text",
    )
    .eq("id", parsed.data.pageId)
    .eq("material_id", material.id)
    .maybeSingle();

  if (pageError || !page) {
    return {
      ok: false,
      error: {
        code: pageError ? "INTERNAL" : "NOT_FOUND",
        message: pageError
          ? "Could not load the selected page."
          : "Material page not found.",
      },
    };
  }

  if (
    parsed.data.reviewStatus === "approved" &&
    !["completed", "not_required"].includes(page.visual_analysis_status)
  ) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message:
          "Visual analysis must finish before this page can be approved.",
      },
    };
  }

  const { data: chunkSet, error: chunkSetError } = await supabase
    .from("material_chunk_sets")
    .select("id,status")
    .eq("material_id", material.id)
    .eq("ingestion_job_id", page.ingestion_job_id)
    .maybeSingle();

  if (chunkSetError || !chunkSet) {
    return {
      ok: false,
      error: {
        code: chunkSetError ? "INTERNAL" : "VALIDATION",
        message: chunkSetError
          ? "Could not load the page's chunk set."
          : "The page no longer belongs to a reviewable material revision.",
      },
    };
  }

  const correctedText = parsed.data.correctedText;
  const normalizedCorrection =
    correctedText === page.original_text ? null : correctedText;
  const correctionChanged = normalizedCorrection !== page.corrected_text;
  const needsChunks =
    chunkSet.status === "staging" ||
    (chunkSet.status === "active" && correctionChanged);

  let chunks: ReturnType<typeof buildMaterialIngestionPayload>["chunks"] = [];
  if (needsChunks) {
    const { data: pageRows, error: pagesError } = await supabase
      .from("material_pages")
      .select(
        "id,source_index,page_number,extraction_status,extraction_method,original_text,corrected_text,confidence,visual_analysis_text",
      )
      .eq("material_id", material.id)
      .eq("ingestion_job_id", page.ingestion_job_id)
      .order("source_index", { ascending: true });

    if (pagesError || !pageRows?.length) {
      return {
        ok: false,
        error: {
          code: "INTERNAL",
          message: "Could not load all pages for chunk replacement.",
        },
      };
    }

    const { data: outlineRow, error: outlineError } = await supabase
      .from("material_outlines")
      .select("items")
      .eq("material_id", material.id)
      .eq("user_id", userId)
      .maybeSingle();

    if (outlineError) {
      return {
        ok: false,
        error: {
          code: "INTERNAL",
          message: "Could not load the material outline.",
        },
      };
    }

    const outline = outlineRow
      ? parseOutline({ items: outlineRow.items })
      : null;
    if (outlineRow && !outline?.success) {
      return {
        ok: false,
        error: {
          code: "VALIDATION",
          message: "The material outline must be corrected before page review.",
        },
      };
    }

    try {
      chunks = buildMaterialIngestionPayload(
        pageRows.map((sourcePage) => {
          const text =
            sourcePage.id === page.id
              ? correctedText
              : (sourcePage.corrected_text ?? sourcePage.original_text ?? "");
          const isOcr = sourcePage.extraction_method === "ocr";
          return {
            page: sourcePage.page_number,
            text,
            visualAnalysisText: sourcePage.visual_analysis_text,
            ...(isOcr
              ? {
                  extractionMethod: "ocr" as const,
                  confidence: sourcePage.confidence ?? undefined,
                }
              : {}),
          };
        }),
        getExtractionMethod(material.content_type),
        outline?.success ? outline.data.items : [],
      ).chunks;
    } catch (error) {
      return {
        ok: false,
        error: {
          code: "VALIDATION",
          message:
            error instanceof Error
              ? error.message
              : "Could not rebuild chunks from the reviewed page text.",
        },
      };
    }
  }

  const { data: reviewData, error: reviewError } = await supabase.rpc(
    "review_material_page",
    {
      p_material_id: material.id,
      p_page_id: page.id,
      p_corrected_text: correctedText,
      p_review_status: parsed.data.reviewStatus,
      p_chunks: chunks,
    },
  );

  if (reviewError) {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "Could not save this page review. Refresh and try again.",
      },
    };
  }

  const reviewResult = reviewPageRpcResultSchema.safeParse(reviewData);
  if (!reviewResult.success) {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "The page review returned an invalid response.",
      },
    };
  }
  if (!reviewResult.data.ok) {
    return {
      ok: false,
      error: {
        code: reviewResult.data.code,
        message: reviewResult.data.message,
      },
    };
  }

  revalidatePath("/library");
  revalidatePath(`/library/${material.id}`);
  revalidatePath("/subjects/[slug]", "layout");
  revalidatePath("/generate");

  return {
    ok: true,
    value: {
      pageId: reviewResult.data.page_id,
      reviewStatus: reviewResult.data.review_status,
      revisionCreated: reviewResult.data.revision_created,
      activated: reviewResult.data.activated,
      materialReviewStatus: reviewResult.data.material_review_status,
    },
  };
}
