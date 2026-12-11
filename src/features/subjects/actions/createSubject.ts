"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/server/supabase/server";
import type { Result } from "@/shared/lib/result";
import { createSubjectSchema, type Subject } from "../schemas/subject";

function createSlug(name: string) {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "subject";
  return `${base}-${crypto.randomUUID().slice(0, 8)}`;
}

export async function createSubjectAction(
  input: unknown,
): Promise<Result<Subject>> {
  const parsed = createSubjectSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message: parsed.error.issues[0]?.message ?? "Invalid subject name.",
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

  const slug = createSlug(parsed.data.name);
  const { data, error } = await supabase
    .from("subjects")
    .insert({
      name: parsed.data.name,
      slug,
      is_system: false,
      user_id: userId,
    })
    .select("id,name,slug,is_system")
    .single();

  if (error) {
    return {
      ok: false,
      error: {
        code: error.code === "23505" ? "VALIDATION" : "INTERNAL",
        message:
          error.code === "23505"
            ? "A subject with that name already exists."
            : "Could not create the subject. Please try again.",
      },
    };
  }

  revalidatePath("/library");
  revalidatePath("/subjects");
  return {
    ok: true,
    value: {
      id: data.id,
      name: data.name,
      slug: data.slug,
      isSystem: data.is_system,
    },
  };
}
