import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/server/supabase/server";
import { getResultsRepository } from "@/features/results/server";
import { ReviewView } from "@/features/results";
import { OrbitLoader } from "@/shared/ui/orbit-loader";

export const metadata: Metadata = {
  title: "Question review",
  description:
    "Review your submitted answers, explanations, and source references.",
};

async function ReviewPageContent({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  await connection();
  const { sessionId } = await params;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/auth/login");

  try {
    const results = await getResultsRepository(userId, sessionId);
    return (
      <ReviewView
        sessionId={sessionId}
        attemptLabel={results.attemptLabel}
        items={results.items}
        sourcePassages={results.sourcePassages}
      />
    );
  } catch {
    redirect(`/exam/${sessionId}`);
  }
}

export const instant = false;

export default function ReviewPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div
          className="flex min-h-[50vh] items-center justify-center"
          aria-busy="true"
        >
          <OrbitLoader size={88} label="Loading your review" />
        </div>
      }
    >
      <ReviewPageContent params={params} />
    </Suspense>
  );
}
