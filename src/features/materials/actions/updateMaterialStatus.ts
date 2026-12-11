"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Result } from "@/shared/lib/result";
import { createClient } from "@/server/supabase/server";

const statusInputSchema = z.object({
  materialId: z.string().uuid(),
  status: z.literal("failed"),
});

const failureResultSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true) }),
  z.object({
    ok: z.literal(false),
    code: z.string(),
    message: z.string(),
  }),
]);

export async function updateMaterialStatusAction(
  input: unknown,
): Promise<Result<null>> {
  const parsed = statusInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Invalid upload failure." },
    };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) {
    return {
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Please sign in again." },
    };
  }

  const { data, error } = await supabase.rpc("fail_material_upload", {
    p_material_id: parsed.data.materialId,
  });

  if (error) {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "Could not record the upload failure.",
      },
    };
  }

  const result = failureResultSchema.safeParse(data);
  if (!result.success) {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "The upload failure returned an invalid response.",
      },
    };
  }

  if (!result.data.ok) {
    return {
      ok: false,
      error: {
        code:
          result.data.code === "NOT_FOUND"
            ? "NOT_FOUND"
            : result.data.code === "UNAUTHENTICATED"
              ? "UNAUTHENTICATED"
              : "VALIDATION",
        message: result.data.message,
      },
    };
  }

  revalidatePath("/library");
  revalidatePath(`/library/${parsed.data.materialId}`);
  revalidatePath("/subjects/[slug]", "layout");
  return { ok: true, value: null };
}
