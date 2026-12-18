import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { HistoryView } from "@/features/results";
import { getQuizHistory } from "@/features/results/server";
import { createClient } from "@/server/supabase/server";

export const metadata: Metadata = {
  title: "Quiz history",
  description:
    "View past quiz attempts, resume unfinished sessions, and review your performance.",
};

async function HistoryPageContent() {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  if (!userId) redirect("/auth/login");

  const page = await getQuizHistory(userId, { limit: 20 });
  return (
    <HistoryView
      items={page.items}
      initialNextCursor={page.nextCursor}
    />
  );
}

export const instant = false;

export default function HistoryPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6" aria-live="polite">
          <span className="sr-only">Loading quiz history...</span>
          <div className="space-y-2" aria-hidden="true">
            <div className="h-3 w-36 animate-pulse rounded bg-muted" />
            <div className="h-9 w-52 animate-pulse rounded bg-muted" />
            <div className="h-4 w-80 max-w-full animate-pulse rounded bg-muted" />
          </div>
          <div className="grid gap-4 sm:grid-cols-3" aria-hidden="true">
            {[0, 1, 2].map((index) => (
              <div
                key={index}
                className="h-32 animate-pulse rounded-xl bg-muted"
              />
            ))}
          </div>
          <div className="space-y-3" aria-hidden="true">
            {[0, 1, 2].map((index) => (
              <div
                key={index}
                className="h-40 animate-pulse rounded-xl bg-muted"
              />
            ))}
          </div>
        </div>
      }
    >
      <HistoryPageContent />
    </Suspense>
  );
}
