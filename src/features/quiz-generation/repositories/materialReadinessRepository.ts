import type { Result } from "@/shared/lib/result";
import { createClient } from "@/server/supabase/server";
import { isMaterialGenerationReady } from "../services/material-readiness";

export type ApprovedSourceMaterial = {
  id: string;
  subjectId: string;
  topicId: string | null;
  pageCount: number | null;
  activeChunkSetId: string;
};

export async function getApprovedMaterialSourcesRepository(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  materialIds: string[],
): Promise<Result<Map<string, ApprovedSourceMaterial>>> {
  const uniqueMaterialIds = [...new Set(materialIds)];
  if (uniqueMaterialIds.length === 0) {
    return { ok: true, value: new Map() };
  }

  const { data: materials, error: materialsError } = await supabase
    .from("materials")
    .select(
      "id,subject_id,topic_id,status,page_count,review_status,active_chunk_set_id",
    )
    .eq("user_id", userId)
    .in("id", uniqueMaterialIds);

  if (materialsError) {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "Could not verify the study source.",
      },
    };
  }

  if (!materials || materials.length !== uniqueMaterialIds.length) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "One or more selected materials are not available.",
      },
    };
  }

  if (
    materials.some(
      (material) =>
        material.status !== "ready" ||
        material.review_status !== "approved" ||
        material.active_chunk_set_id === null,
    )
  ) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message:
          "Selected materials must be fully indexed and approved before quiz generation.",
      },
    };
  }

  const chunkSetIds = materials.map((material) => material.active_chunk_set_id);
  const { data: chunkSets, error: chunkSetsError } = await supabase
    .from("material_chunk_sets")
    .select("id,material_id,status")
    .in("id", chunkSetIds)
    .eq("status", "active");

  if (chunkSetsError) {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "Could not verify the active source index.",
      },
    };
  }

  const chunkSetsById = new Map(
    (chunkSets ?? []).map((chunkSet) => [chunkSet.id, chunkSet]),
  );
  const approvedMaterials = new Map<string, ApprovedSourceMaterial>();

  for (const material of materials) {
    const activeChunkSet = chunkSetsById.get(material.active_chunk_set_id);
    if (!isMaterialGenerationReady(material, activeChunkSet)) {
      return {
        ok: false,
        error: {
          code: "VALIDATION",
          message:
            "Selected materials must be fully indexed and approved before quiz generation.",
        },
      };
    }

    approvedMaterials.set(material.id, {
      id: material.id,
      subjectId: material.subject_id,
      topicId: material.topic_id,
      pageCount: material.page_count,
      activeChunkSetId: material.active_chunk_set_id,
    });
  }

  return { ok: true, value: approvedMaterials };
}
