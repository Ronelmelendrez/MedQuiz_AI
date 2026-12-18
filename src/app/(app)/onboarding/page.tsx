import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getOnboarding, OnboardingView } from "@/features/onboarding";
import { createClient } from "@/server/supabase/server";

export const metadata: Metadata = {
  title: "Onboarding",
  description:
    "Set up your MedQuiz AI account and prepare your personalized study workspace.",
};

async function OnboardingContent() {
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error) throw error;

  const userId = data?.claims?.sub;
  if (typeof userId !== "string" || !userId) {
    redirect("/auth/login");
  }

  const onboarding = await getOnboarding(userId);
  if (onboarding.onboardedAt) {
    redirect("/dashboard");
  }

  return (
    <OnboardingView
      subjects={onboarding.subjects}
      initialSchoolYear={onboarding.schoolYear}
      initialSelectedSubjectIds={onboarding.selectedSubjectIds}
    />
  );
}

export const instant = false;

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl space-y-6" aria-live="polite">
          <span className="sr-only">Loading onboarding...</span>
          <div className="space-y-2" aria-hidden="true">
            <div className="h-5 w-44 animate-pulse rounded bg-muted" />
            <div className="h-9 w-72 max-w-full animate-pulse rounded bg-muted" />
            <div className="h-4 w-full max-w-xl animate-pulse rounded bg-muted" />
          </div>
          <div
            className="h-[460px] animate-pulse rounded-xl bg-muted"
            aria-hidden="true"
          />
        </div>
      }
    >
      <OnboardingContent />
    </Suspense>
  );
}
