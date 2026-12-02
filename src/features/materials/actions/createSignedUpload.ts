"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import type { Result } from "@/shared/lib/result";
import { createClient } from "@/server/supabase/server";
import { materialUploadSchema } from "../schemas/material";
import {
  createMaterialRepository,
  updateMaterialStatusRepository,
} from "../repositories/materialRepository";

export type SignedMaterialUpload = {
  materialId: string;
  path: string;
  token: string;
  signedUrl: string;
};

export async function createSignedMaterialUploadAction(
  input: unknown,
): Promise<Result<SignedMaterialUpload>> {
  const parsed = materialUploadSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message: parsed.error.issues[0]?.message ?? "Invalid material",
      },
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

  const { data: topic, error: topicError } = await supabase
    .from("topics")
    .select("id")
    .eq("id", parsed.data.topicId)
    .eq("user_id", userId)
    .single();

  if (topicError || !topic) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Topic not found." },
    };
  }

  const extension = parsed.data.fileName.split(".").pop()?.toLowerCase();
  const path = `${userId}/${parsed.data.topicId}/${randomUUID()}.${extension}`;

  try {
    const material = await createMaterialRepository({
      userId,
      topicId: parsed.data.topicId,
      fileName: parsed.data.fileName,
      contentType: parsed.data.contentType,
      byteSize: parsed.data.byteSize,
      storagePath: path,
    });

    const { data, error } = await supabase.storage
      .from("medquiz-materials")
      .createSignedUploadUrl(path);

    if (error || !data) {
      await updateMaterialStatusRepository(userId, material.id, "failed");
      throw error ?? new Error("Could not create upload URL");
    }

    revalidatePath("/library");
    return {
      ok: true,
      value: {
        materialId: material.id,
        path,
        token: data.token,
        signedUrl: data.signedUrl,
      },
    };
  } catch {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "Could not prepare the upload. Please try again.",
      },
    };
  }
}
