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
    .select("storage_path")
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

  const { data: deleted, error: deleteError } = await supabase
    .from("materials")
    .delete()
    .eq("id", parsed.data.materialId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (deleteError || !deleted) {
    return {
      ok: false,
      error: {
        code: deleteError ? "INTERNAL" : "NOT_FOUND",
        message: deleteError
          ? "The file was removed, but its library record could not be deleted. Please refresh and try again."
          : "The material no longer exists in your library.",
      },
    };
  }

  revalidatePath("/library");
  revalidatePath(`/library/${parsed.data.materialId}`);
  revalidatePath("/subjects/[slug]", "layout");
  revalidatePath("/generate");
  return { ok: true, value: null };
}
