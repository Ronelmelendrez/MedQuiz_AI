import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ResultsView } from "@/features/results";
import { getResultsRepository } from "@/features/results/server";
import { createClient } from "@/server/supabase/server";

export const metadata: Metadata = {
  title: "Exam results",
  description:
    "View your quiz score, topic performance, and recommendations for review.",
};

async function ResultsPageContent({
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
    const results = await getResultsRepository(userId, sessionId, {
      includeSourcePassages: false,
    });
    return (
      <ResultsView
        sessionId={sessionId}
        attemptLabel={results.attemptLabel}
        score={results.score}
        correct={results.correct}
        total={results.total}
        missed={results.missed}
        sourceDeletedCount={results.sourceDeletedCount}
        sourceDeletedMissedCount={results.sourceDeletedMissedCount}
        topicBreakdown={results.topicBreakdown}
      />
    );
  } catch {
    redirect(`/exam/${sessionId}`);
  }
}

export const instant = false;

export default function ResultsPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-5" aria-live="polite">
          <span className="sr-only">Loading your results...</span>
          <div className="space-y-3" aria-hidden="true">
            <div className="h-3 w-36 animate-pulse rounded bg-muted" />
            <div className="h-9 w-2/3 animate-pulse rounded bg-muted" />
            <div className="h-4 w-72 max-w-full animate-pulse rounded bg-muted" />
          </div>
          <div
            className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(260px,0.7fr)]"
            aria-hidden="true"
          >
            <div className="h-48 animate-pulse rounded-xl bg-muted" />
            <div className="h-48 animate-pulse rounded-xl bg-muted" />
          </div>
          <div className="h-64 animate-pulse rounded-xl bg-muted" />
          <div className="h-72 animate-pulse rounded-xl bg-muted" />
        </div>
      }
    >
      <ResultsPageContent params={params} />
    </Suspense>
  );
}
