"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/server/supabase/server";
import type { Result } from "@/shared/lib/result";
import { renameTopicSchema, type Topic } from "../schemas/subject";

export async function renameTopicAction(
  input: unknown,
): Promise<Result<Topic>> {
  const parsed = renameTopicSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message: parsed.error.issues[0]?.message ?? "Invalid topic.",
      },
    };
  }

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();
  const userId = authData?.claims?.sub;

  if (typeof userId !== "string") {
    return {
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Please sign in again." },
    };
  }

  const { data, error } = await supabase
    .from("topics")
    .update({ name: parsed.data.name })
    .eq("id", parsed.data.topicId)
    .eq("user_id", userId)
    .select("id,subject_id,name")
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      error: {
        code: error.code === "23505" ? "VALIDATION" : "INTERNAL",
        message:
          error.code === "23505"
            ? "That topic already exists in this subject."
            : "Could not rename the topic. Please try again.",
      },
    };
  }

  if (!data) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Topic not found." },
    };
  }

  revalidatePath("/library");
  revalidatePath("/library/[slugOrMaterialId]", "page");
  revalidatePath("/library/[slugOrMaterialId]/[topicId]", "page");
  revalidatePath("/subjects/[slug]", "layout");
  return {
    ok: true,
    value: { id: data.id, subjectId: data.subject_id, name: data.name },
  };
}
