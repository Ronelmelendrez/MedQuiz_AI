"use server";

import { createHash, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Result } from "@/shared/lib/result";
import { createClient } from "@/server/supabase/server";
import {
  MAX_PASTED_TEXT_LENGTH,
  textMaterialSchema,
} from "../schemas/material";
import { normalizePastedText } from "../services/material";

const createTextInputSchema = z.object({
  subjectId: z.string().uuid(),
  topicId: z.string().uuid().nullable(),
  title: z.string(),
  text: z.string().max(MAX_PASTED_TEXT_LENGTH),
  allowDuplicate: z.boolean().optional().default(false),
});

const createTextJobResultSchema = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    duplicate: z.literal(false),
    material_id: z.string().uuid(),
    job_id: z.string().uuid(),
  }),
  z.object({
    ok: z.literal(true),
    duplicate: z.literal(true),
    existing_title: z.string(),
  }),
  z.object({
    ok: z.literal(false),
    code: z.string(),
    message: z.string(),
  }),
]);

export type TextMaterialCreation =
  | { status: "created"; materialId: string; jobId: string }
  | { status: "duplicate"; existingTitle: string };

export async function createTextMaterialAction(
  input: unknown,
): Promise<Result<TextMaterialCreation>> {
  const rawInput = createTextInputSchema.safeParse(input);
  if (!rawInput.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message:
          rawInput.error.issues[0]?.message ?? "Invalid pasted text material.",
      },
    };
  }

  const text = normalizePastedText(rawInput.data.text);
  const parsed = textMaterialSchema.safeParse({
    ...rawInput.data,
    text,
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message:
          parsed.error.issues[0]?.message ?? "Invalid pasted text material.",
      },
    };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (typeof claims?.claims?.sub !== "string") {
    return {
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Please sign in again." },
    };
  }

  const { data: featureFlag, error: featureFlagError } = await supabase
    .from("app_feature_flags")
    .select("enabled")
    .eq("key", "paste_text_materials")
    .maybeSingle();
  if (featureFlagError) {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "Could not verify whether pasted materials are enabled.",
      },
    };
  }
  if (!featureFlag?.enabled) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message: "Pasted text materials are temporarily unavailable.",
      },
    };
  }

  const sourceSha256 = createHash("sha256").update(text, "utf8").digest("hex");
  const requestId = randomUUID();
  const { data, error } = parsed.data.topicId
    ? await supabase.rpc("create_text_material_job", {
        p_request_id: requestId,
        p_topic_id: parsed.data.topicId,
        p_title: parsed.data.title,
        p_raw_text: text,
        p_source_sha256: sourceSha256,
        p_allow_duplicate: rawInput.data.allowDuplicate,
      })
    : await supabase.rpc("create_unassigned_text_material_job", {
        p_request_id: requestId,
        p_subject_id: parsed.data.subjectId,
        p_title: parsed.data.title,
        p_raw_text: text,
        p_source_sha256: sourceSha256,
        p_allow_duplicate: rawInput.data.allowDuplicate,
      });

  if (error) {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "Could not save this pasted material. Please try again.",
      },
    };
  }

  const result = createTextJobResultSchema.safeParse(data);
  if (!result.success) {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "The pasted material save returned an invalid response.",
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
              : result.data.code === "VALIDATION"
                ? "VALIDATION"
                : "INTERNAL",
        message: result.data.message,
      },
    };
  }
  if (result.data.duplicate) {
    return {
      ok: true,
      value: {
        status: "duplicate",
        existingTitle: result.data.existing_title,
      },
    };
  }

  revalidatePath("/library");
  revalidatePath("/subjects/[slug]", "layout");
  return {
    ok: true,
    value: {
      status: "created",
      materialId: result.data.material_id,
      jobId: result.data.job_id,
    },
  };
}
