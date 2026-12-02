import { Suspense } from "react";
import { redirect } from "next/navigation";
import { DashboardView, getDashboard } from "@/features/analytics";
import { createClient } from "@/server/supabase/server";

async function DashboardContent() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  if (!userId) {
    redirect("/auth/login");
  }

  const dashboard = await getDashboard(userId);

  return <DashboardView data={dashboard} />;
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <p aria-live="polite" className="text-muted-foreground">
          Loading your study overview...
        </p>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
