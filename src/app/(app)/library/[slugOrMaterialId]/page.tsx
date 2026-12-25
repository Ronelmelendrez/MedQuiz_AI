import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { MaterialDetailView } from "@/features/materials";
import { getMaterialDetail } from "@/features/materials/server";
import { createClient } from "@/server/supabase/server";

export const metadata: Metadata = {
  title: "Library item",
  description:
    "View a study material and its extracted content in the MedQuiz AI library.",
};

async function LibrarySegmentContent({
  params,
}: {
  params: Promise<{ slugOrMaterialId: string }>;
}) {
  await connection();
  const { slugOrMaterialId } = await params;

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  if (!userId) redirect("/auth/login");

  if (z.string().uuid().safeParse(slugOrMaterialId).success) {
    const detail = await getMaterialDetail(userId, slugOrMaterialId);
    if (!detail) notFound();
    return <MaterialDetailView {...detail} />;
  }

  redirect(`/subjects/${encodeURIComponent(slugOrMaterialId)}`);
}

export default function LibrarySegmentPage({
  params,
}: {
  params: Promise<{ slugOrMaterialId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6" aria-live="polite">
          <span className="sr-only">Loading library...</span>
          <div className="space-y-3" aria-hidden="true">
            <div className="h-8 w-36 animate-pulse rounded bg-muted" />
            <div className="h-10 w-2/3 animate-pulse rounded bg-muted" />
            <div className="h-4 w-56 animate-pulse rounded bg-muted" />
          </div>
          <div
            className="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,0.75fr)]"
            aria-hidden="true"
          >
            <div className="h-[44rem] animate-pulse rounded-xl bg-muted" />
            <div className="space-y-4">
              <div className="h-72 animate-pulse rounded-xl bg-muted" />
              <div className="h-48 animate-pulse rounded-xl bg-muted" />
            </div>
          </div>
        </div>
      }
    >
      <LibrarySegmentContent params={params} />
    </Suspense>
  );
}
