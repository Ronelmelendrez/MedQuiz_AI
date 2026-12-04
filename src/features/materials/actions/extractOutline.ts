"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Result } from "@/shared/lib/result";
import { createClient } from "@/server/supabase/server";
import {
  extractDocumentText,
  extractOutlineWithAi,
} from "@/server/ai/topic-extraction";
import {
  replaceMaterialChunksRepository,
  saveMaterialOutlineRepository,
} from "../repositories/materialRepository";
import { outlineFromHeadingText } from "../services/outline";
import type { MaterialOutline } from "../schemas/outline";

const extractInputSchema = z.object({
  materialId: z.string().uuid(),
});

export async function extractMaterialOutlineAction(
  input: unknown,
): Promise<Result<MaterialOutline>> {
  const parsed = extractInputSchema.safeParse(input);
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

  const { data: material, error } = await supabase
    .from("materials")
    .select("id,content_type,storage_path,page_count")
    .eq("id", parsed.data.materialId)
    .eq("user_id", userId)
    .single();

  if (error || !material) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Material not found." },
    };
  }

  try {
    const { data: downloaded, error: downloadError } = await supabase.storage
      .from("medquiz-materials")
      .download(material.storage_path);

    if (downloadError || !downloaded) {
      throw downloadError ?? new Error("Could not download material");
    }

    const extracted = await extractDocumentText(
      material.content_type,
      await downloaded.arrayBuffer(),
    );
    const outlineText = extracted.pages
      .map(({ page, text }) => (page ? `[Page ${page}]\n${text}` : text))
      .join("\n\n");
    const aiItems = await extractOutlineWithAi(
      outlineText,
      extracted.pageCount ?? material.page_count,
    );
    const items =
      aiItems ??
      outlineFromHeadingText(
        outlineText,
        extracted.pageCount ?? material.page_count,
      );

    if (items.length === 0) {
      return {
        ok: false,
        error: {
          code: "VALIDATION",
          message: "No outline could be detected. You can add topics manually.",
        },
      };
    }

    await replaceMaterialChunksRepository(material.id, extracted.pages, items);

    await supabase
      .from("materials")
      .update({
        status: "ready",
        page_count: extracted.pageCount ?? material.page_count,
      })
      .eq("id", material.id)
      .eq("user_id", userId);

    const outline = await saveMaterialOutlineRepository({
      userId,
      materialId: material.id,
      items,
      status: aiItems ? "generated" : "generated",
    });

    revalidatePath("/library");
    revalidatePath(`/library/${material.id}`);
    revalidatePath("/generate");
    return { ok: true, value: outline };
  } catch (caughtError) {
    await supabase
      .from("materials")
      .update({ status: "failed" })
      .eq("id", material.id)
      .eq("user_id", userId);
    revalidatePath(`/library/${material.id}`);

    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message:
          caughtError instanceof Error
            ? caughtError.message
            : "Could not extract the outline.",
      },
    };
  }
}
