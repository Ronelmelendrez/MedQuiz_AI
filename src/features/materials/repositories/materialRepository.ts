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
