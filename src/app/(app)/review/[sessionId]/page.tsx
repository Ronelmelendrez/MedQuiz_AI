import { redirect } from "next/navigation";
import { createClient } from "@/server/supabase/server";
import { getResultsRepository } from "@/features/results/server";
import { ResultsView } from "@/features/results";

export default async function ReviewPage({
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
