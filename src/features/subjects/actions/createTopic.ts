"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/server/supabase/server";
import type { Result } from "@/shared/lib/result";
import { normalizeTopicInput } from "../services/topic";
import type { Topic } from "../schemas/subject";

export async function createTopicAction(
  input: unknown,
): Promise<Result<Topic>> {
  const parsed = normalizeTopicInput(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message: parsed.error.issues[0]?.message ?? "Invalid topic",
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

  const { data: topic, error } = await supabase
    .from("topics")
    .insert({
      subject_id: parsed.data.subjectId,
      name: parsed.data.name,
      user_id: userId,
    })
    .select("id,subject_id,name")
    .single();

  if (error) {
    return {
      ok: false,
      error: {
        code: error.code === "23505" ? "VALIDATION" : "INTERNAL",
        message:
          error.code === "23505"
            ? "That topic already exists in this subject."
            : "Could not add the topic. Please try again.",
      },
    };
  }

  revalidatePath("/library");
  revalidatePath("/library/[slugOrMaterialId]", "page");
  revalidatePath("/subjects/[slug]", "layout");
  return {
    ok: true,
    value: {
      id: topic.id,
      subjectId: topic.subject_id,
      name: topic.name,
    },
  };
}
