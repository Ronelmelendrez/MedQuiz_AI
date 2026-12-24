import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { DashboardView, getDashboard } from "@/features/analytics";
import { createClient } from "@/server/supabase/server";
import { OrbitLoader } from "@/shared/ui/orbit-loader";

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
        <div
          className="flex min-h-[40vh] items-center justify-center py-10"
          aria-busy="true"
        >
          <OrbitLoader size={88} label="Loading your dashboard" />
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
