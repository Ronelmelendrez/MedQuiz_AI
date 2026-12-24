"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Clock3,
  Filter,
  History,
  RotateCcw,
  Target,
  type LucideIcon,
} from "lucide-react";
import { startExamAction } from "@/features/exam-session";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Card, CardContent } from "@/shared/ui/card";
import { LoadMore } from "@/shared/ui/load-more";
import { loadQuizHistoryAction } from "../actions/loadQuizHistory";
import type { QuizHistoryItem } from "../repositories/historyRepository";

function formatStartedAt(value: string) {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function HistoryStat({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
}) {
  return (
    <Card className="shadow-sm">
      <CardContent className="p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <span
            aria-hidden="true"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-primary"
          >
            <Icon className="h-4 w-4" />
          </span>
        </div>
        <p className="mt-3 font-mono text-3xl font-semibold tabular-nums tracking-tight">
          {value}
        </p>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          {detail}
        </p>
      </CardContent>
    </Card>
  );
}

export function HistoryView({
  items: initialItems,
  initialNextCursor,
  subjects,
  topics,
  initialFilters,
}: {
  items: QuizHistoryItem[];
  initialNextCursor: string | null;
  subjects: Array<{ id: string; name: string }>;
  topics: Array<{ id: string; subjectId: string; name: string }>;
  initialFilters: {
    subjectId: string;
    topicId: string;
    status: "all" | "completed" | "in_progress";
  };
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [nextCursor, setNextCursor] = useState(initialNextCursor);
  const [error, setError] = useState<string | null>(null);
  const [pendingSessionId, setPendingSessionId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [selectedSubjectId, setSelectedSubjectId] = useState(
    initialFilters.subjectId,
  );
  const [selectedTopicId, setSelectedTopicId] = useState(
    initialFilters.topicId,
  );
  const [selectedStatus, setSelectedStatus] = useState(initialFilters.status);
  const availableTopics = selectedSubjectId
    ? topics.filter((topic) => topic.subjectId === selectedSubjectId)
    : topics;
  const hasFilters =
    Boolean(initialFilters.subjectId) ||
    Boolean(initialFilters.topicId) ||
    initialFilters.status !== "all";
  const completed = items.filter((item) => item.submittedAt !== null);
  const scoredCompleted = completed.filter((item) => item.score !== null);
  const inProgress = items.filter((item) => item.submittedAt === null);
  const averageScore =
    scoredCompleted.length > 0
      ? Math.round(
          scoredCompleted.reduce((sum, item) => sum + (item.score ?? 0), 0) /
            scoredCompleted.length,
        )
      : null;

  const activeByJobId = new Map<string, QuizHistoryItem>();
  for (const item of inProgress) {
    if (item.jobId && !activeByJobId.has(item.jobId)) {
      activeByJobId.set(item.jobId, item);
    }
  }

  async function loadMore() {
    setError(null);
    const result = await loadQuizHistoryAction({
      cursor: nextCursor,
      limit: 20,
      filters: {
        subjectId: initialFilters.subjectId || undefined,
        topicId: initialFilters.topicId || undefined,
        status:
          initialFilters.status === "all" ? undefined : initialFilters.status,
      },
    });
    if (!result.ok) {
      setError(result.error.message);
      return false;
    }

    setItems((current) => {
      const existingIds = new Set(current.map((item) => item.id));
      const newItems = result.value.items.filter(
        (item) => !existingIds.has(item.id),
      );
      return [...current, ...newItems];
    });
    setNextCursor(result.value.nextCursor);

    const firstNewItem = result.value.items[0];
    if (firstNewItem) {
      window.requestAnimationFrame(() => {
        document.getElementById(`history-item-${firstNewItem.id}`)?.focus();
      });
    }
    return true;
  }

  function retake(item: QuizHistoryItem) {
    const jobId = item.jobId;
    if (!jobId) return;
    setError(null);
    setPendingSessionId(item.id);
    startTransition(async () => {
      const result = await startExamAction(item.configId, jobId);
      setPendingSessionId(null);
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      router.push(`/exam/${result.value}`);
    });
  }

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
            Your practice record
          </p>
          <h1 className="font-heading text-3xl tracking-tight sm:text-4xl">
            Quiz history
          </h1>
          <p className="max-w-xl text-muted-foreground">
            Resume unfinished sessions, review completed attempts, or practice a
            quiz again.
          </p>
        </div>
        <Button asChild>
          <Link href="/generate">
            Start a new quiz
            <ArrowRight />
          </Link>
        </Button>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <HistoryStat
          label="Total attempts"
          value={String(items.length)}
          detail="Most recent sessions"
          icon={History}
        />
        <HistoryStat
          label="Completed"
          value={String(completed.length)}
          detail="Submitted quiz sessions"
          icon={BadgeCheck}
        />
        <HistoryStat
          label="Average score"
          value={averageScore === null ? "—" : `${averageScore}%`}
          detail={
            scoredCompleted.length > 0
              ? `Across ${scoredCompleted.length} scored attempts`
              : "Complete a quiz to see your score"
          }
          icon={Target}
        />
      </div>

      <form
        action="/history"
        method="get"
        className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
      >
        <div className="grid gap-1.5">
          <label
            htmlFor="history-subject-filter"
            className="text-sm font-medium"
          >
            Subject
          </label>
          <select
            id="history-subject-filter"
            name="subjectId"
            value={selectedSubjectId}
            onChange={(event) => {
              setSelectedSubjectId(event.currentTarget.value);
              setSelectedTopicId("");
            }}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">All subjects</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="history-topic-filter" className="text-sm font-medium">
            Topic
          </label>
          <select
            id="history-topic-filter"
            name="topicId"
            value={selectedTopicId}
            onChange={(event) => setSelectedTopicId(event.currentTarget.value)}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">All topics</option>
            {availableTopics.map((topic) => (
              <option key={topic.id} value={topic.id}>
                {topic.name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-1.5">
          <label
            htmlFor="history-status-filter"
            className="text-sm font-medium"
          >
            Status
          </label>
          <select
            id="history-status-filter"
            name="status"
            value={selectedStatus}
            onChange={(event) => {
              const value = event.currentTarget.value;
              setSelectedStatus(
                value === "completed" || value === "in_progress"
                  ? value
                  : "all",
              );
            }}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="all">All attempts</option>
            <option value="completed">Completed</option>
            <option value="in_progress">In progress</option>
          </select>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <Button type="submit">
            <Filter aria-hidden="true" />
            Apply filters
          </Button>
          {hasFilters && (
            <Button asChild variant="outline">
              <Link href="/history">Clear</Link>
            </Button>
          )}
        </div>
      </form>

      {error && (
        <p
          className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
          role="alert"
        >
          {error}
        </p>
      )}

      {items.length > 0 ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Recent attempts</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Showing the latest loaded sessions.
              </p>
            </div>
            <Badge variant="secondary" className="font-mono tabular-nums">
              {items.length}
            </Badge>
          </div>
          <ol className="space-y-3">
            {items.map((item) => {
              const isComplete = item.submittedAt !== null;
              const activeAttempt =
                isComplete && item.jobId
                  ? activeByJobId.get(item.jobId)
                  : undefined;
              const progressPercent =
                item.questionCount > 0
                  ? Math.round((item.answeredCount / item.questionCount) * 100)
                  : 0;
              const completedAt = item.submittedAt
                ? formatStartedAt(item.submittedAt)
                : null;

              return (
                <li
                  id={`history-item-${item.id}`}
                  key={item.id}
                  tabIndex={-1}
                  className="rounded-xl"
                >
                  <Card className="shadow-sm transition-shadow hover:shadow-md">
                    <CardContent className="space-y-4 p-4 sm:p-5">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex min-w-0 items-start gap-3">
                          <span
                            aria-hidden="true"
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted text-primary"
                          >
                            {isComplete ? (
                              <BookOpen className="h-4 w-4" />
                            ) : (
                              <Clock3 className="h-4 w-4" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="break-words font-semibold">
                                {item.title}
                              </h3>
                              <Badge
                                variant={isComplete ? "secondary" : "outline"}
                                className="capitalize"
                              >
                                {isComplete ? "Completed" : "In progress"}
                              </Badge>
                            </div>
                            <p className="mt-1 text-sm text-muted-foreground">
                              {item.subject} · {item.topic} · {item.difficulty}
                            </p>
                            <p className="mt-1 font-mono text-xs text-muted-foreground">
                              Started {formatStartedAt(item.startedAt)}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-baseline gap-2 sm:text-right">
                          {isComplete ? (
                            item.score !== null ? (
                              <>
                                <span className="font-mono text-3xl font-semibold tabular-nums">
                                  {item.score}%
                                </span>
                                <span className="text-xs text-muted-foreground">
                                  {item.correctCount}/{item.questionCount}{" "}
                                  correct
                                </span>
                              </>
                            ) : (
                              <span className="text-sm text-muted-foreground">
                                Score unavailable
                              </span>
                            )
                          ) : (
                            <span className="font-mono text-sm tabular-nums text-muted-foreground">
                              {item.answeredCount}/{item.questionCount} answered
                            </span>
                          )}
                        </div>
                      </div>

                      {!isComplete && (
                        <div
                          className="h-2 overflow-hidden rounded-full bg-muted"
                          role="progressbar"
                          aria-label={`Quiz progress for ${item.title}`}
                          aria-valuemin={0}
                          aria-valuemax={Math.max(1, item.questionCount)}
                          aria-valuenow={item.answeredCount}
                          aria-valuetext={`${item.answeredCount} of ${item.questionCount} questions answered`}
                        >
                          <div
                            aria-hidden="true"
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${progressPercent}%` }}
                          />
                        </div>
                      )}

                      <div className="flex flex-col gap-2 border-t pt-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-xs text-muted-foreground">
                          {isComplete
                            ? `${item.questionCount} questions${
                                item.sourceDeletedCount > 0
                                  ? ` · ${item.sourceDeletedCount} source deleted`
                                  : ""
                              } · completed ${completedAt}`
                            : item.stage
                              ? `Current stage: ${item.stage}`
                              : `${item.questionCount} questions`}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {isComplete ? (
                            <>
                              <Button asChild size="sm" variant="outline">
                                <Link href={`/results/${item.id}`}>
                                  View results
                                </Link>
                              </Button>
                              <Button asChild size="sm" variant="ghost">
                                <Link href={`/review/${item.id}`}>
                                  Review answers
                                </Link>
                              </Button>
                              {activeAttempt ? (
                                <Button asChild size="sm">
                                  <Link href={`/exam/${activeAttempt.id}`}>
                                    Resume active quiz
                                    <ArrowRight />
                                  </Link>
                                </Button>
                              ) : item.jobId &&
                                item.availableQuestionCount > 0 ? (
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={isPending}
                                  onClick={() => retake(item)}
                                >
                                  <RotateCcw />
                                  {pendingSessionId === item.id
                                    ? "Starting..."
                                    : "Retake quiz"}
                                </Button>
                              ) : item.sourceDeletedCount > 0 ? (
                                <span className="self-center text-xs text-muted-foreground">
                                  Source questions deleted; retake unavailable
                                </span>
                              ) : null}
                            </>
                          ) : (
                            <Button asChild size="sm">
                              <Link href={`/exam/${item.id}`}>
                                Resume quiz
                                <ArrowRight />
                              </Link>
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ol>
          <LoadMore onLoadMore={loadMore} hasMore={nextCursor !== null} />
          <p className="sr-only" aria-live="polite">
            {items.length} quiz attempts loaded.
          </p>
        </div>
      ) : hasFilters ? (
        <Card className="shadow-sm">
          <CardContent className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-primary">
              <History className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-semibold">No matching quiz attempts</h2>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                Try changing or clearing your filters to see more attempts.
              </p>
            </div>
            <Button asChild variant="outline" className="mt-1">
              <Link href="/history">Clear filters</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card className="shadow-sm">
          <CardContent className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-primary">
              <History className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-semibold">No quiz attempts yet</h2>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                Completed and unfinished quizzes will appear here so you can
                review progress or continue studying.
              </p>
            </div>
            <Button asChild variant="outline" className="mt-1">
              <Link href="/generate">Generate your first quiz</Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </section>
  );
}
