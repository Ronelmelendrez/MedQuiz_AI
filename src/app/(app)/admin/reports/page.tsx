import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AdminReportsView, getAdminReports } from "@/features/admin-reports";
import { createClient } from "@/server/supabase/server";

export const metadata: Metadata = {
  title: "Admin reports",
  description:
    "Review and resolve user-submitted reports from the MedQuiz AI admin workspace.",
};

async function AdminReportsContent() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error) throw error;

  const userId = data?.claims?.sub;
  if (typeof userId !== "string" || !userId) {
    redirect("/auth/login");
  }

  const reports = await getAdminReports(userId);
  if (reports === null) notFound();

  return <AdminReportsView reports={reports} />;
}

export default function AdminReportsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6" aria-live="polite">
          <span className="sr-only">Loading reported questions...</span>
          <div className="space-y-2" aria-hidden="true">
            <div className="h-3 w-36 animate-pulse rounded bg-muted" />
            <div className="h-9 w-64 animate-pulse rounded bg-muted" />
            <div className="h-4 w-full max-w-2xl animate-pulse rounded bg-muted" />
          </div>
          <div
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
            aria-hidden="true"
          >
            {[0, 1, 2, 3].map((index) => (
              <div
                key={index}
                className="h-24 animate-pulse rounded-xl bg-muted"
              />
            ))}
          </div>
          <div
            className="h-[420px] animate-pulse rounded-xl bg-muted"
            aria-hidden="true"
          />
        </div>
      }
    >
      <AdminReportsContent />
    </Suspense>
  );
}
