import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ResultsView } from "@/features/results";
import { getResultsRepository } from "@/features/results/server";
import { createClient } from "@/server/supabase/server";
import { OrbitLoader } from "@/shared/ui/orbit-loader";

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
        <div
          className="flex min-h-[50vh] items-center justify-center"
          aria-busy="true"
        >
          <OrbitLoader size={88} label="Loading your results" />
        </div>
      }
    >
      <ResultsPageContent params={params} />
    </Suspense>
  );
}
