"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Result } from "@/shared/lib/result";
import { createClient } from "@/server/supabase/server";

const deleteMaterialInputSchema = z.object({
  materialId: z.string().uuid(),
});

export async function deleteMaterialAction(
  input: unknown,
): Promise<Result<null>> {
  const parsed = deleteMaterialInputSchema.safeParse(input);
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

  const { data: material, error: lookupError } = await supabase
    .from("materials")
    .select("source_type,storage_path")
    .eq("id", parsed.data.materialId)
    .eq("user_id", userId)
    .maybeSingle();

  if (lookupError) {
    return {
      ok: false,
      error: { code: "INTERNAL", message: "Could not find the material." },
    };
  }

  if (!material) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Material not found." },
    };
  }

  if (material.storage_path) {
    const { error: storageError } = await supabase.storage
      .from("medquiz-materials")
      .remove([material.storage_path]);

    if (storageError) {
      return {
        ok: false,
        error: {
          code: "INTERNAL",
          message: "Could not delete the uploaded file. Please try again.",
        },
      };
    }
  }

  const { data: deleteData, error: deleteError } = await supabase.rpc(
    "delete_material_with_derived_questions",
    { p_material_id: parsed.data.materialId },
  );

  const deleteResult = z
    .discriminatedUnion("ok", [
      z.object({ ok: z.literal(true) }),
      z.object({
        ok: z.literal(false),
        code: z.string(),
        message: z.string(),
      }),
    ])
    .safeParse(deleteData);

  if (deleteError || !deleteResult.success) {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: material.storage_path
          ? "The file was removed, but its material record could not be deleted. Please refresh and try again."
          : "Could not delete the material. Please try again.",
      },
    };
  }
  if (!deleteResult.data.ok) {
    return {
      ok: false,
      error: {
        code:
          deleteResult.data.code === "NOT_FOUND"
            ? "NOT_FOUND"
            : deleteResult.data.code === "UNAUTHENTICATED"
              ? "UNAUTHENTICATED"
              : "INTERNAL",
        message: deleteResult.data.message,
      },
    };
  }

  revalidatePath("/library");
  revalidatePath(`/library/${parsed.data.materialId}`);
  revalidatePath("/subjects/[slug]", "layout");
  revalidatePath("/generate");
  return { ok: true, value: null };
}
