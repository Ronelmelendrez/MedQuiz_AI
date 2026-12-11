"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Result } from "@/shared/lib/result";
import { createClient } from "@/server/supabase/server";
import { outlineSchema } from "../schemas/outline";
import {
  reassignMaterialChunkSectionsRepository,
  saveMaterialOutlineRepository,
} from "../repositories/materialRepository";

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
    const items = parsed.data.items.map((item) => ({
      ...item,
      id: item.id ?? randomUUID(),
    }));
    await saveMaterialOutlineRepository({
      userId,
      materialId: parsed.data.materialId,
      items,
      status: parsed.data.confirm ? "confirmed" : "draft",
    });
    await reassignMaterialChunkSectionsRepository(
      parsed.data.materialId,
      items,
    );
    revalidatePath("/library");
    revalidatePath(`/library/${parsed.data.materialId}`);
    revalidatePath("/subjects/[slug]", "layout");
    revalidatePath("/generate");
    return { ok: true, value: null };
  } catch {
    return {
      ok: false,
      error: { code: "INTERNAL", message: "Could not save the outline." },
    };
  }
}
