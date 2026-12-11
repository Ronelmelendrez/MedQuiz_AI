"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/server/supabase/server";
import type { Result } from "@/shared/lib/result";
import { completeOnboardingRepository } from "../repositories/onboardingRepository";
import { completeOnboardingSchema } from "../schemas/onboarding";

type CompletedOnboarding = { subjectId: string };

export async function completeOnboardingAction(
  input: unknown,
): Promise<Result<CompletedOnboarding>> {
  const parsed = completeOnboardingSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message:
          parsed.error.issues[0]?.message ??
          "Choose a school year and at least one subject.",
      },
    };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getClaims();
    if (error) throw error;

    const userId = data?.claims?.sub;
    if (typeof userId !== "string" || !userId) {
      return {
        ok: false,
        error: {
          code: "UNAUTHENTICATED",
          message: "Please sign in again to finish setting up your account.",
        },
      };
    }

    const completed = await completeOnboardingRepository(userId, parsed.data);
    revalidatePath("/onboarding");
    revalidatePath("/library");
    revalidatePath("/subjects");
    revalidatePath("/generate");
    return { ok: true, value: { subjectId: completed.subjectId } };
  } catch (error) {
    console.error("Could not complete onboarding.", error);
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message:
          error instanceof Error
            ? error.message
            : "Could not save your onboarding details. Please try again.",
      },
    };
  }
}
