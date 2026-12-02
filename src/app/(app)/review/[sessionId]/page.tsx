import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/server/supabase/server";
import { getResultsRepository } from "@/features/results/server";
import { ResultsView } from "@/features/results";

async function ReviewPageContent({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/auth/login");

  try {
    const results = await getResultsRepository(userId, sessionId);
    return (
      <ResultsView
        sessionId={sessionId}
        score={results.score}
        correct={results.correct}
        total={results.total}
        items={results.items}
        missed={results.missed}
        topicBreakdown={results.topicBreakdown}
        sourcePassages={results.sourcePassages}
      />
    );
  } catch {
    redirect("/dashboard");
  }
}

export default function ReviewPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <p aria-live="polite" className="text-muted-foreground">
          Loading your review...
        </p>
      }
    >
      <ReviewPageContent params={params} />
    </Suspense>
  );
}
