import { createClient } from "@/server/supabase/server";
import { assignMaterialChunkSections } from "../services/material";
import type {
  Material,
  MaterialPage,
  MaterialReviewStatus,
  MaterialStatus,
} from "../schemas/material";
import type { MaterialOutline, OutlineItem } from "../schemas/outline";

export async function getMaterialsRepository(
  userId: string,
): Promise<Material[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("materials")
    .select(
      "id,subject_id,topic_id,file_name,source_type,content_type,byte_size,storage_path,status,review_status,page_count,created_at",
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (data ?? []).map((material) => ({
    id: material.id,
    subjectId: material.subject_id,
    topicId: material.topic_id,
    fileName: material.file_name,
    sourceType: material.source_type as Material["sourceType"],
    contentType: material.content_type,
    byteSize: material.byte_size,
    storagePath: material.storage_path,
    status: material.status as MaterialStatus,
    reviewStatus: material.review_status as MaterialReviewStatus,
    pageCount: material.page_count,
    createdAt: material.created_at,
  }));
}

export async function getMaterialDetailRepository(
  userId: string,
  materialId: string,
) {
  const supabase = await createClient();
  const { data: material, error: materialError } = await supabase
    .from("materials")
    .select(
      "id,subject_id,topic_id,file_name,source_type,content_type,byte_size,storage_path,status,review_status,page_count,created_at,active_chunk_set_id,active_ingestion_job_id",
    )
    .eq("id", materialId)
    .eq("user_id", userId)
    .maybeSingle();

  if (materialError) throw materialError;
  if (!material) return null;

  const [topicResult, outlineResult] = await Promise.all([
    material.topic_id
      ? supabase
          .from("topics")
          .select("id,subject_id,name")
          .eq("id", material.topic_id)
          .eq("user_id", userId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase
      .from("material_outlines")
      .select("id,material_id,items,status")
      .eq("material_id", materialId)
      .eq("user_id", userId)
      .maybeSingle(),
  ]);

  if (topicResult.error) throw topicResult.error;
  if (outlineResult.error) throw outlineResult.error;
  const { data: subject, error: subjectError } = await supabase
    .from("subjects")
    .select("name")
    .eq("id", material.subject_id)
    .maybeSingle();

  if (subjectError) throw subjectError;
  if (!subject) return null;

  let pageJobId = material.active_ingestion_job_id;
  if (pageJobId) {
    const { data: currentJob, error: currentJobError } = await supabase
      .from("material_ingestion_jobs")
      .select("status")
      .eq("id", pageJobId)
      .eq("material_id", materialId)
      .maybeSingle();

    if (currentJobError) throw currentJobError;
    if (currentJob?.status !== "completed") pageJobId = null;
  }

  if (!pageJobId && material.active_chunk_set_id) {
    const { data: activeChunkSet, error: chunkSetError } = await supabase
      .from("material_chunk_sets")
      .select("ingestion_job_id")
      .eq("id", material.active_chunk_set_id)
      .eq("material_id", materialId)
      .maybeSingle();

    if (chunkSetError) throw chunkSetError;
    pageJobId = activeChunkSet?.ingestion_job_id ?? null;
  }

  let pages: MaterialPage[] = [];
  if (pageJobId) {
    const { data: pageRows, error: pagesError } = await supabase
      .from("material_pages")
      .select(
        "id,source_index,page_number,extraction_status,extraction_method,original_text,corrected_text,confidence,visual_analysis_status,visual_analysis_text,visual_analysis_provider,visual_analysis_model,visual_analysis_version,visual_analysis_error,review_status",
      )
      .eq("material_id", materialId)
      .eq("ingestion_job_id", pageJobId)
      .order("source_index", { ascending: true });

    if (pagesError) throw pagesError;
    pages = (pageRows ?? []).map((page) => ({
      id: page.id,
      sourceIndex: page.source_index,
      pageNumber: page.page_number,
      extractionStatus:
        page.extraction_status as MaterialPage["extractionStatus"],
      extractionMethod:
        page.extraction_method as MaterialPage["extractionMethod"],
      originalText: page.original_text,
      correctedText: page.corrected_text,
      confidence: page.confidence,
      visualAnalysisStatus:
        page.visual_analysis_status as MaterialPage["visualAnalysisStatus"],
      visualAnalysisText: page.visual_analysis_text,
      visualAnalysisProvider: page.visual_analysis_provider,
      visualAnalysisModel: page.visual_analysis_model,
      visualAnalysisVersion: page.visual_analysis_version,
      visualAnalysisError: page.visual_analysis_error,
      reviewStatus: page.review_status as MaterialPage["reviewStatus"],
    }));
  }

  return {
    material: {
      id: material.id,
      subjectId: material.subject_id,
      topicId: material.topic_id,
      fileName: material.file_name,
      sourceType: material.source_type as Material["sourceType"],
      contentType: material.content_type,
      byteSize: material.byte_size,
      storagePath: material.storage_path,
      status: material.status as MaterialStatus,
      reviewStatus: material.review_status as MaterialReviewStatus,
      pageCount: material.page_count,
      createdAt: material.created_at,
    },
    topic: topicResult.data
      ? {
          id: topicResult.data.id,
          subjectId: topicResult.data.subject_id,
          name: topicResult.data.name,
        }
      : {
          id: null,
          subjectId: material.subject_id,
          name: "No topic",
        },
    subjectName: subject.name,
    pages,
    outline: outlineResult.data
      ? {
          id: outlineResult.data.id,
          materialId: outlineResult.data.material_id,
          items: outlineResult.data.items as OutlineItem[],
          status: outlineResult.data.status as MaterialOutline["status"],
        }
      : null,
  };
}

export async function getMaterialOutlinesRepository(
  userId: string,
): Promise<MaterialOutline[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("material_outlines")
    .select("id,material_id,items,status")
    .eq("user_id", userId);

  if (error) throw error;

  return (data ?? []).map((outline) => ({
    id: outline.id,
    materialId: outline.material_id,
    items: outline.items as OutlineItem[],
    status: outline.status as MaterialOutline["status"],
  }));
}

export async function saveMaterialOutlineRepository(input: {
  userId: string;
  materialId: string;
  items: OutlineItem[];
  status: MaterialOutline["status"];
}) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("material_outlines")
    .upsert(
      {
        material_id: input.materialId,
        user_id: input.userId,
        items: input.items,
        status: input.status,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "material_id" },
    )
    .select("id,material_id,items,status")
    .single();

  if (error) throw error;

  return {
    id: data.id,
    materialId: data.material_id,
    items: data.items as OutlineItem[],
    status: data.status as MaterialOutline["status"],
  };
}

export async function reassignMaterialChunkSectionsRepository(
  materialId: string,
  outlineItems: OutlineItem[],
) {
  const supabase = await createClient();
  const { data: chunks, error: selectError } = await supabase
    .from("material_chunks")
    .select("id,page,chunk_index,content")
    .eq("material_id", materialId)
    .order("chunk_index", { ascending: true });

  if (selectError) throw selectError;
  if (!chunks?.length) return;

  const assignments = assignMaterialChunkSections(
    chunks.map((chunk) => ({
      ...chunk,
      page: chunk.page as number | null,
      chunkIndex: chunk.chunk_index,
    })),
    outlineItems,
  );
  const { error } = await supabase.rpc("update_material_chunk_sections", {
    p_material_id: materialId,
    p_assignments: assignments.map(({ id, sectionId }) => ({
      id,
      section_id: sectionId,
    })),
  });

  if (error) throw error;
}
