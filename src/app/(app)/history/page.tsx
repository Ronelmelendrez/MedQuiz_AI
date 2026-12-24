import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { HistoryView } from "@/features/results";
import { getQuizHistory } from "@/features/results/server";
import { getLibrary } from "@/features/subjects";
import { createClient } from "@/server/supabase/server";
import { z } from "zod";

export const metadata: Metadata = {
  title: "Quiz history",
  description:
    "View past quiz attempts, resume unfinished sessions, and review your performance.",
};

type HistorySearchParams = {
  subjectId?: string | string[];
  topicId?: string | string[];
  status?: string | string[];
};

async function HistoryPageContent({
  searchParams,
}: {
  searchParams: Promise<HistorySearchParams>;
}) {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  if (!userId) redirect("/auth/login");

  const params = await searchParams;
  const subjectParam =
    typeof params.subjectId === "string" ? params.subjectId : "";
  const topicParam = typeof params.topicId === "string" ? params.topicId : "";
  const requestedStatus =
    typeof params.status === "string" ? params.status : "";
  const library = await getLibrary(userId);
  const selectedSubject = library.subjects.find(
    (subject) =>
      subject.id === subjectParam &&
      z.string().uuid().safeParse(subjectParam).success,
  );
  const selectedTopic = library.topics.find(
    (topic) =>
      topic.id === topicParam &&
      z.string().uuid().safeParse(topicParam).success &&
      (!selectedSubject || topic.subjectId === selectedSubject.id),
  );
  const status: "completed" | "in_progress" | undefined =
    requestedStatus === "completed"
      ? "completed"
      : requestedStatus === "in_progress"
        ? "in_progress"
        : undefined;
  const filters = {
    subjectId: selectedSubject?.id,
    topicId: selectedTopic?.id,
    status,
  };
  const page = await getQuizHistory(userId, {
    limit: 20,
    filters,
  });

  return (
    <HistoryView
      items={page.items}
      initialNextCursor={page.nextCursor}
      subjects={library.subjects}
      topics={library.topics}
      initialFilters={{
        subjectId: filters.subjectId ?? "",
        topicId: filters.topicId ?? "",
        status: status ?? "all",
      }}
      key={`${filters.subjectId ?? ""}:${filters.topicId ?? ""}:${status ?? ""}`}
    />
  );
}

export const instant = false;

export default function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<HistorySearchParams>;
}) {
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
      <HistoryPageContent searchParams={searchParams} />
    </Suspense>
  );
}
