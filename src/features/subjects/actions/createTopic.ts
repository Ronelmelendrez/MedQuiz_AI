"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/server/supabase/server";
import type { Result } from "@/shared/lib/result";
import { addTopicRepository } from "../repositories/subjectRepository";
import { normalizeTopicInput, isDuplicateTopic } from "../services/topic";
import type { Topic } from "../schemas/subject";

const subjectAccessSchema = z.object({
  subjectId: z.string().uuid(),
});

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

  const access = subjectAccessSchema.safeParse(parsed.data);
  if (!access.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Invalid subject" },
    };
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) {
    return {
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Please sign in again." },
    };
  }

  const userId = data.claims.sub;
  const { data: existingTopics } = await supabase
    .from("topics")
    .select("subject_id,name")
    .eq("user_id", userId)
    .eq("subject_id", access.data.subjectId);

  const mappedTopics =
    existingTopics?.map((topic) => ({
      subjectId: topic.subject_id,
      name: topic.name,
    })) ?? [];

  if (isDuplicateTopic(mappedTopics, parsed.data)) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message: "That topic already exists in this subject.",
      },
    };
  }

  try {
    const topic = await addTopicRepository(
      userId,
      access.data.subjectId,
      parsed.data.name,
    );
    revalidatePath("/library");
    return { ok: true, value: topic };
  } catch {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "Could not add the topic. Please try again.",
      },
    };
  }
}
