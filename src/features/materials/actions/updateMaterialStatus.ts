"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Result } from "@/shared/lib/result";
import { createClient } from "@/server/supabase/server";
import { updateMaterialStatusRepository } from "../repositories/materialRepository";

const statusInputSchema = z.object({
  materialId: z.string().uuid(),
  status: z.enum(["uploaded", "parsing", "ready", "failed"]),
});

export async function updateMaterialStatusAction(
  input: unknown,
): Promise<Result<null>> {
  const parsed = statusInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Invalid material status." },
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
    await updateMaterialStatusRepository(
      userId,
      parsed.data.materialId,
      parsed.data.status,
    );
    revalidatePath("/library");
    return { ok: true, value: null };
  } catch {
    return {
      ok: false,
      error: { code: "INTERNAL", message: "Could not update upload status." },
    };
  }
}
