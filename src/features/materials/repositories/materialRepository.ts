import { createClient } from "@/server/supabase/server";
import type { Material, MaterialStatus } from "../schemas/material";
import type { MaterialOutline, OutlineItem } from "../schemas/outline";

export async function getMaterialsRepository(
  userId: string,
): Promise<Material[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("materials")
    .select(
      "id,topic_id,file_name,content_type,byte_size,storage_path,status,page_count,created_at",
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (data ?? []).map((material) => ({
    id: material.id,
    topicId: material.topic_id,
    fileName: material.file_name,
    contentType: material.content_type,
    byteSize: material.byte_size,
    storagePath: material.storage_path,
    status: material.status as MaterialStatus,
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
      "id,topic_id,file_name,content_type,byte_size,storage_path,status,page_count,created_at",
    )
    .eq("id", materialId)
    .eq("user_id", userId)
    .maybeSingle();

  if (materialError) throw materialError;
  if (!material) return null;

  const [topicResult, outlineResult] = await Promise.all([
    supabase
      .from("topics")
      .select("id,subject_id,name")
      .eq("id", material.topic_id)
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("material_outlines")
      .select("id,material_id,items,status")
      .eq("material_id", materialId)
      .eq("user_id", userId)
      .maybeSingle(),
  ]);

  if (topicResult.error) throw topicResult.error;
  if (outlineResult.error) throw outlineResult.error;
  if (!topicResult.data) return null;

  const { data: subject, error: subjectError } = await supabase
    .from("subjects")
    .select("name")
    .eq("id", topicResult.data.subject_id)
    .maybeSingle();

  if (subjectError) throw subjectError;
  if (!subject) return null;

  return {
    material: {
      id: material.id,
      topicId: material.topic_id,
      fileName: material.file_name,
      contentType: material.content_type,
      byteSize: material.byte_size,
      storagePath: material.storage_path,
      status: material.status as MaterialStatus,
      pageCount: material.page_count,
      createdAt: material.created_at,
    },
    topic: {
      id: topicResult.data.id,
      subjectId: topicResult.data.subject_id,
      name: topicResult.data.name,
    },
    subjectName: subject.name,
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

export async function createMaterialRepository(input: {
  userId: string;
  topicId: string;
  fileName: string;
  contentType: string;
  byteSize: number;
  storagePath: string;
}) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("materials")
    .insert({
      user_id: input.userId,
      topic_id: input.topicId,
      file_name: input.fileName,
      content_type: input.contentType,
      byte_size: input.byteSize,
      storage_path: input.storagePath,
      status: "uploaded",
    })
    .select("id")
    .single();

  if (error) throw error;
  return data;
}

export async function updateMaterialStatusRepository(
  userId: string,
  materialId: string,
  status: MaterialStatus,
) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("materials")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", materialId)
    .eq("user_id", userId);

  if (error) throw error;
}

export async function deleteMaterialRepository(
  userId: string,
  materialId: string,
) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("materials")
    .select("storage_path")
    .eq("id", materialId)
    .eq("user_id", userId)
    .single();

  if (error) throw error;

  await supabase.storage.from("medquiz-materials").remove([data.storage_path]);

  const { error: deleteError } = await supabase
    .from("materials")
    .delete()
    .eq("id", materialId)
    .eq("user_id", userId);

  if (deleteError) throw deleteError;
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

export async function replaceMaterialChunksRepository(
  materialId: string,
  text: string,
  pageCount: number | null,
) {
  const supabase = await createClient();
  await supabase.from("material_chunks").delete().eq("material_id", materialId);

  const paragraphs = text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.replace(/\s+/g, " ").trim())
    .filter((paragraph) => paragraph.length >= 40);

  if (paragraphs.length === 0) return [];

  const chunkCount = Math.min(paragraphs.length, 120);
  const rows = Array.from({ length: chunkCount }, (_, index) => {
    const paragraph = paragraphs[index];
    const page =
      pageCount && pageCount > 0
        ? Math.min(
            pageCount,
            Math.max(1, Math.floor((index / chunkCount) * pageCount) + 1),
          )
        : null;
    return {
      material_id: materialId,
      page,
      content: paragraph.slice(0, 6000),
    };
  });

  const { data, error } = await supabase
    .from("material_chunks")
    .insert(rows)
    .select("id,page,content");

  if (error) throw error;
  return data ?? [];
}
