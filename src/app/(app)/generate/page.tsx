import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/server/supabase/server";
import { getLibrary } from "@/features/subjects";
import { getOutlines, getMaterials } from "@/features/materials/server";
import { getQuizConfigs, QuizConfigForm } from "@/features/quiz-generation";
import { getSettings } from "@/features/settings/server";

export const metadata: Metadata = {
  title: "Generate quiz",
  description:
    "Create a focused medical quiz from your selected subject, topic, and study materials.",
};

type GenerateSearchParams = Record<string, string | string[] | undefined>;

async function GeneratePageContent({
  searchParams,
}: {
  searchParams: Promise<GenerateSearchParams>;
}) {
  await connection();
  const params = await searchParams;
  const initialSubjectId =
    typeof params.subjectId === "string" ? params.subjectId : undefined;
  const initialTopicId =
    typeof params.topicId === "string" ? params.topicId : undefined;
  const initialMaterialId =
    typeof params.materialId === "string" ? params.materialId : undefined;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  if (!userId) {
    redirect("/auth/login");
  }

  const [library, materials, outlines, recentConfigs, settings] =
    await Promise.all([
      getLibrary(userId),
      getMaterials(userId),
      getOutlines(userId),
      getQuizConfigs(userId),
      getSettings(userId),
    ]);

  const materialNames = new Map(
    materials.map((material) => [material.id, material.fileName]),
  );
  const preferredSubjectId = settings.selectedSubjectIds.find((subjectId) =>
    library.subjects.some((subject) => subject.id === subjectId),
  );

  return (
    <QuizConfigForm
      subjects={library.subjects}
      topics={library.topics}
      materials={materials}
      outlines={outlines.map((outline) => ({
        ...outline,
        materialName:
          materialNames.get(outline.materialId) ?? "Source document",
      }))}
      recentConfigs={recentConfigs}
      initialSubjectId={initialSubjectId ?? preferredSubjectId}
      initialTopicId={
        initialTopicId === undefined ? undefined : initialTopicId || null
      }
      initialMaterialId={initialMaterialId}
      initialSourceMode={settings.defaultSourceMode}
    />
  );
}

export const instant = false;

export default function GeneratePage({
  searchParams,
}: {
  searchParams: Promise<GenerateSearchParams>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6" aria-live="polite">
          <span className="sr-only">Loading quiz setup...</span>
          <div
            className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
            aria-hidden="true"
          >
            <div className="space-y-2">
              <div className="h-3 w-40 animate-pulse rounded bg-muted" />
              <div className="h-9 w-56 animate-pulse rounded bg-muted" />
              <div className="h-4 w-80 max-w-full animate-pulse rounded bg-muted" />
            </div>
            <div className="h-10 w-36 animate-pulse rounded-md bg-muted" />
          </div>
          <div
            className="grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(280px,0.8fr)]"
            aria-hidden="true"
          >
            <div className="h-[760px] animate-pulse rounded-xl bg-muted" />
            <div className="space-y-4">
              <div className="h-96 animate-pulse rounded-xl bg-muted" />
              <div className="h-56 animate-pulse rounded-xl bg-muted" />
              <div className="h-64 animate-pulse rounded-xl bg-muted" />
            </div>
          </div>
        </div>
      }
    >
      <GeneratePageContent searchParams={searchParams} />
    </Suspense>
  );
}
