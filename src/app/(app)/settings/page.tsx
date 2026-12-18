import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { SettingsView } from "@/features/settings";
import { getSettings } from "@/features/settings/server";
import { createClient } from "@/server/supabase/server";

export const metadata: Metadata = {
  title: "Settings",
  description:
    "Manage your MedQuiz AI account, study preferences, and privacy settings.",
};

async function SettingsPageContent() {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  if (!userId) redirect("/auth/login");

  const claims = data.claims as {
    email?: string;
    user_metadata?: {
      avatar_url?: string;
      picture?: string;
      full_name?: string;
      name?: string;
    };
  };
  const initialData = await getSettings(userId);
  return (
    <SettingsView
      initialData={initialData}
      account={{
        email: claims.email ?? null,
        name:
          claims.user_metadata?.full_name ??
          claims.user_metadata?.name ??
          null,
        avatarUrl:
          claims.user_metadata?.avatar_url ??
          claims.user_metadata?.picture ??
          null,
      }}
    />
  );
}

export const instant = false;

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6" aria-live="polite">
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
