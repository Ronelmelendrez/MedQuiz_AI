"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Result } from "@/shared/lib/result";
import { createClient } from "@/server/supabase/server";
import { outlineSchema } from "../schemas/outline";
import { saveMaterialOutlineRepository } from "../repositories/materialRepository";

const saveOutlineInputSchema = z.object({
  materialId: z.string().uuid(),
  items: outlineSchema.shape.items,
  confirm: z.boolean().optional().default(false),
});

export async function saveMaterialOutlineAction(
  input: unknown,
): Promise<Result<null>> {
  const parsed = saveOutlineInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message: parsed.error.issues[0]?.message ?? "Invalid outline.",
      },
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
    await saveMaterialOutlineRepository({
      userId,
      materialId: parsed.data.materialId,
      items: parsed.data.items,
      status: parsed.data.confirm ? "confirmed" : "draft",
    });
    revalidatePath("/library");
    revalidatePath(`/library/${parsed.data.materialId}`);
    revalidatePath("/generate");
    return { ok: true, value: null };
  } catch {
    return {
      ok: false,
      error: { code: "INTERNAL", message: "Could not save the outline." },
    };
  }
}
