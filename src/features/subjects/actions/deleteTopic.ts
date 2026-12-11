"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/server/supabase/server";
import type { Result } from "@/shared/lib/result";
import { deleteTopicSchema } from "../schemas/subject";

export async function deleteTopicAction(
  input: unknown,
): Promise<Result<{ movedMaterials: number }>> {
  const parsed = deleteTopicSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Invalid topic selection." },
    };
  }

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();
  if (typeof authData?.claims?.sub !== "string") {
    return {
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Please sign in again." },
    };
  }

  const { data, error } = await supabase.rpc("delete_topic_move_materials", {
    p_topic_id: parsed.data.topicId,
    p_destination_topic_id: parsed.data.destinationTopicId ?? null,
  });

  if (error) {
    const isValidation = error.code === "23514";
    return {
      ok: false,
      error: {
        code:
          error.code === "P0002"
            ? "NOT_FOUND"
            : isValidation
              ? "VALIDATION"
              : error.code === "42501"
                ? "FORBIDDEN"
                : "INTERNAL",
        message:
          isValidation || error.code === "P0002" || error.code === "42501"
            ? error.message
            : "Could not delete the topic. Please try again.",
      },
    };
  }

  revalidatePath("/library");
  revalidatePath("/library/[slugOrMaterialId]", "page");
  revalidatePath("/library/[slugOrMaterialId]/[topicId]", "page");
  revalidatePath("/subjects/[slug]", "layout");
  revalidatePath("/generate");
  revalidatePath("/history");
  return { ok: true, value: { movedMaterials: data ?? 0 } };
}
