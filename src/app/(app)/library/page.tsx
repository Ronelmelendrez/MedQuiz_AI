import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/server/supabase/server";
import { getLibrary, LibraryView } from "@/features/subjects";
import { getMaterials, getOutlines } from "@/features/materials/server";

type LibrarySearchParams = Record<string, string | string[] | undefined>;

async function LibraryContent({
  searchParams,
}: {
  searchParams: Promise<LibrarySearchParams>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  if (!userId) {
    redirect("/auth/login");
  }

  const [library, materials, outlines] = await Promise.all([
    getLibrary(userId),
    getMaterials(userId),
    getOutlines(userId),
  ]);

  return (
    <LibraryView
      subjects={library.subjects}
      topics={library.topics}
      materials={materials}
      outlines={outlines}
      initialSubjectId={
        typeof params.subjectId === "string" ? params.subjectId : undefined
      }
      showUploadGuide={params.onboarding === "1"}
    />
  );
}

export default function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<LibrarySearchParams>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6" aria-live="polite">
          <span className="sr-only">Loading your library...</span>
          <div
            className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
            aria-hidden="true"
          >
            <div className="space-y-2">
              <div className="h-3 w-36 animate-pulse rounded bg-muted" />
              <div className="h-9 w-48 animate-pulse rounded bg-muted" />
              <div className="h-4 w-72 max-w-full animate-pulse rounded bg-muted" />
            </div>
            <div className="h-10 w-36 animate-pulse rounded-md bg-muted" />
          </div>
          <div
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            aria-hidden="true"
          >
            {[0, 1, 2, 3].map((index) => (
              <div
                key={index}
                className="h-32 animate-pulse rounded-xl bg-muted"
              />
            ))}
          </div>
          <div
            className="grid gap-4 lg:grid-cols-[minmax(230px,0.72fr)_minmax(0,1.8fr)]"
            aria-hidden="true"
          >
            <div className="h-72 animate-pulse rounded-xl bg-muted" />
            <div className="h-72 animate-pulse rounded-xl bg-muted" />
          </div>
          <div
            className="h-64 animate-pulse rounded-xl bg-muted"
            aria-hidden="true"
          />
        </div>
      }
    >
      <LibraryContent searchParams={searchParams} />
    </Suspense>
  );
}
