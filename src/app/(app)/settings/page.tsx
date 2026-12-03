import { Suspense } from "react";
import { redirect } from "next/navigation";
import { SettingsView } from "@/features/settings";
import { getSettings } from "@/features/settings/server";
import { createClient } from "@/server/supabase/server";

async function SettingsPageContent() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  if (!userId) redirect("/auth/login");

  const initialData = await getSettings(userId);
  return <SettingsView initialData={initialData} />;
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl space-y-6" aria-live="polite">
          <span className="sr-only">Loading settings...</span>
          <div className="space-y-2" aria-hidden="true">
            <div className="h-3 w-36 animate-pulse rounded bg-muted" />
            <div className="h-9 w-64 animate-pulse rounded bg-muted" />
            <div className="h-4 w-96 max-w-full animate-pulse rounded bg-muted" />
          </div>
          <div className="h-56 animate-pulse rounded-xl bg-muted" />
          <div className="h-44 animate-pulse rounded-xl bg-muted" />
          <div className="h-72 animate-pulse rounded-xl bg-muted" />
          <div className="h-56 animate-pulse rounded-xl bg-muted" />
        </div>
      }
    >
      <SettingsPageContent />
    </Suspense>
  );
}
