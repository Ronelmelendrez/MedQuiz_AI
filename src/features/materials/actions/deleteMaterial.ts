"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Result } from "@/shared/lib/result";
import { createClient } from "@/server/supabase/server";
import { deleteMaterialRepository } from "../repositories/materialRepository";

const deleteInputSchema = z.object({
  materialId: z.string().uuid(),
});

export async function deleteMaterialAction(
  input: unknown,
): Promise<Result<null>> {
  const parsed = deleteInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Invalid material." },
    };
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) {
    return {
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Please sign in again." },
    };
  }

  try {
    await deleteMaterialRepository(userId, parsed.data.materialId);
    revalidatePath("/library");
    return { ok: true, value: null };
  } catch {
    return {
      ok: false,
      error: { code: "INTERNAL", message: "Could not delete the material." },
    };
  }
}
