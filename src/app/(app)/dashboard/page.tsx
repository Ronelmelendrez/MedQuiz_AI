import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { DashboardView, getDashboard } from "@/features/analytics";
import { createClient } from "@/server/supabase/server";

export const metadata: Metadata = {
  title: "Dashboard",
  description:
    "Review your study progress, recent quizzes, and next recommended practice.",
};

async function DashboardContent() {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  if (!userId) {
    redirect("/auth/login");
  }

  const dashboard = await getDashboard(userId);

  return <DashboardView data={dashboard} />;
}

export const instant = false;

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-5" aria-live="polite">
          <span className="sr-only">Loading dashboard...</span>
          <div className="space-y-3" aria-hidden="true">
            <div className="h-3 w-36 animate-pulse rounded bg-muted" />
            <div className="h-10 w-56 animate-pulse rounded bg-muted" />
            <div className="h-4 w-80 max-w-full animate-pulse rounded bg-muted" />
          </div>
          <div
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            aria-hidden="true"
          >
            {[0, 1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-32 animate-pulse rounded-xl bg-muted"
              />
            ))}
          </div>
          <div
            className="grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]"
            aria-hidden="true"
          >
            <div className="h-72 animate-pulse rounded-xl bg-muted" />
            <div className="h-72 animate-pulse rounded-xl bg-muted" />
          </div>
          <div className="grid gap-4 lg:grid-cols-2" aria-hidden="true">
            <div className="h-60 animate-pulse rounded-xl bg-muted" />
            <div className="h-60 animate-pulse rounded-xl bg-muted" />
          </div>
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
