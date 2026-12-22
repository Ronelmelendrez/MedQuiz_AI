"use client";

import { useState } from "react";
import { Flag, FileText } from "lucide-react";
import type {
  SubjectReviewFilterOptions,
  SubjectReviewQuestion,
} from "../queries/getSubjectWorkspace";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";
import { cn } from "@/shared/lib/utils";
import shellStyles from "@/shared/ui/app-shell.module.css";
import { RetakeQuizButton } from "./RetakeQuizButton";
import { LoadMore } from "@/shared/ui/load-more";
import { Button } from "@/shared/ui/button";
import { Label } from "@/shared/ui/label";
import { loadSubjectReviewAction } from "../actions/loadSubjectLists";

type ReviewGroup = {
  quizId: string;
  quizName: string | null;
  jobId: string;
  questions: SubjectReviewQuestion[];
};

function groupByQuiz(questions: SubjectReviewQuestion[]): ReviewGroup[] {
  const groups = new Map<string, ReviewGroup>();
  for (const question of questions) {
    const key = `${question.quizId}:${question.jobId}`;
    const group = groups.get(key) ?? {
      quizId: question.quizId,
      quizName: question.quizName,
      jobId: question.jobId,
      questions: [],
    };
    group.questions.push(question);
    groups.set(key, group);
  }
  return [...groups.values()];
}

type ReviewFiltersProps = {
  topicId: string | null | undefined;
  quizCount: number | null;
  flagged: boolean;
  filtering: boolean;
  options: SubjectReviewFilterOptions;
  onApply: (filters: {
    topicId: string | null | undefined;
    quizCount: number | null;
    flagged: boolean;
  }) => Promise<void>;
};

function ReviewFilters({
  topicId,
  quizCount,
  flagged,
  filtering,
  options,
  onApply,
}: ReviewFiltersProps) {
  return (
    <div
      className={`${shellStyles.sheet} flex flex-wrap items-end gap-3 p-4`}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="review-topic-filter" className="font-semibold">
          Topic
        </Label>
        <select
          id="review-topic-filter"
          value={
            topicId === null ? "__no_topic__" : (topicId ?? "")
          }
          disabled={filtering}
          onChange={(event) =>
            void onApply({
              topicId:
                event.target.value === "__no_topic__"
                  ? null
                  : event.target.value || undefined,
              quizCount,
              flagged,
            })
          }
          className="h-10 min-w-44 rounded-none border border-[var(--rule)] bg-[var(--paper)] px-3 text-sm shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]"
        >
          <option value="">All topics</option>
          {options.topics.map((topic) => (
            <option
              key={topic.id ?? "__no_topic__"}
              value={topic.id ?? "__no_topic__"}
            >
              {topic.name}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="review-quiz-count-filter" className="font-semibold">
          Quiz questions
        </Label>
        <select
          id="review-quiz-count-filter"
          value={quizCount ?? ""}
          disabled={filtering}
          onChange={(event) =>
            void onApply({
              topicId,
              quizCount: event.target.value
                ? Number(event.target.value)
                : null,
              flagged,
            })
          }
          className="h-10 min-w-44 rounded-none border border-[var(--rule)] bg-[var(--paper)] px-3 text-sm shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]"
        >
          <option value="">All quiz totals</option>
          {options.quizCounts.map((count) => (
            <option key={count} value={count}>
              {count}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="review-status-filter" className="font-semibold">
          Status
        </Label>
        <select
          id="review-status-filter"
          value={flagged ? "flagged" : "all"}
          disabled={filtering}
          onChange={(event) =>
            void onApply({
              topicId,
              quizCount,
              flagged: event.target.value === "flagged",
            })
          }
          className="h-10 rounded-none border border-[var(--rule)] bg-[var(--paper)] px-3 text-sm shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]"
        >
          <option value="all">All review questions</option>
          <option value="flagged">Flagged only</option>
        </select>
      </div>
      {(topicId !== undefined || quizCount !== null || flagged) && (
        <Button
          type="button"
          variant="ghost"
          disabled={filtering}
          className="rounded-none font-[family-name:var(--font-rubric)] font-bold tracking-[0.08em] uppercase hover:bg-[var(--paper-deep)]"
          onClick={() =>
            void onApply({
              topicId: undefined,
              quizCount: null,
              flagged: false,
            })
          }
        >
          Clear filters
        </Button>
      )}
    </div>
  );
}

export function SubjectReviewView({
  subjectId,
  questions: initialQuestions,
  initialNextCursor,
  filterOptions,
}: {
  subjectId: string;
  questions: SubjectReviewQuestion[];
  initialNextCursor: string | null;
  filterOptions: SubjectReviewFilterOptions;
}) {
  const [questions, setQuestions] = useState(initialQuestions);
  const [nextCursor, setNextCursor] = useState(initialNextCursor);
  const [error, setError] = useState<string | null>(null);
  const [topicId, setTopicId] = useState<string | null | undefined>(
    undefined,
  );
  const [quizCount, setQuizCount] = useState<number | null>(null);
  const [flagged, setFlagged] = useState(false);
  const [filtering, setFiltering] = useState(false);
  const groups = groupByQuiz(questions);

  async function loadMore() {
    setError(null);
    const result = await loadSubjectReviewAction({
      subjectId,
      cursor: nextCursor,
      limit: 20,
      topicId,
      quizCount,
      flagged,
    });
    if (!result.ok) {
      setError(result.error.message);
      return false;
    }

    setQuestions((current) => {
      const ids = new Set(current.map((question) => question.id));
      return [
        ...current,
        ...result.value.items.filter((question) => !ids.has(question.id)),
      ];
    });
    setNextCursor(result.value.nextCursor);

    const first = result.value.items[0];
    if (first) {
      window.requestAnimationFrame(() =>
        document.getElementById(`subject-review-${first.id}`)?.focus(),
      );
    }
    return true;
  }

  async function applyFilters(next: {
    topicId: string | null | undefined;
    quizCount: number | null;
    flagged: boolean;
  }) {
    setError(null);
    setFiltering(true);
    setTopicId(next.topicId);
    setQuizCount(next.quizCount);
    setFlagged(next.flagged);

    try {
      const result = await loadSubjectReviewAction({
        subjectId,
        cursor: null,
        limit: 20,
        ...next,
      });
      if (!result.ok) {
        setError(result.error.message);
        return;
      }

      setQuestions(result.value.items);
      setNextCursor(result.value.nextCursor);
    } catch {
      setError("Could not apply the review filters. Please try again.");
    } finally {
      setFiltering(false);
    }
  }

  if (groups.length === 0) {
    return (
      <div className="space-y-5">
        {error && (
          <p
            className="border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
            role="alert"
          >
            {error}
          </p>
        )}
        <ReviewFilters
          topicId={topicId}
          quizCount={quizCount}
          flagged={flagged}
          filtering={filtering}
          options={filterOptions}
          onApply={applyFilters}
        />
        <Card className={shellStyles.sheet}>
          <CardContent className="py-8">
            <p className={shellStyles.rubricTitle}>
              No questions need review.
            </p>
            <p className="mt-2 text-sm text-[var(--ink-soft)]">
              Missed or flagged questions appear here until a later submitted
              answer is correct and unflagged.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {error && (
        <p
          className="border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
          role="alert"
        >
          {error}
        </p>
      )}
      <p className="text-sm text-[var(--ink-soft)]">
        Review shows each question’s latest submitted answer. A correct,
        unflagged answer clears it from this list.
      </p>
      <ReviewFilters
        topicId={topicId}
        quizCount={quizCount}
        flagged={flagged}
        filtering={filtering}
        options={filterOptions}
        onApply={applyFilters}
      />
      {groups.map((group) => (
        <Card key={`${group.quizId}:${group.jobId}`} className={shellStyles.sheet}>
          <CardHeader
            className={`${shellStyles.sheetHeader} flex flex-col justify-between gap-3 sm:flex-row sm:items-center`}
          >
            <div>
              <CardTitle className={shellStyles.rubricTitle}>
                {group.quizName?.trim() || "Quiz"}
              </CardTitle>
              <p className="mt-1 text-sm text-[var(--ink-soft)]">
                {group.questions.length} question
                {group.questions.length === 1 ? "" : "s"} to revisit
              </p>
            </div>
            <div>
              <RetakeQuizButton configId={group.quizId} jobId={group.jobId} />
              <p className="mt-1 text-xs text-[var(--ink-soft)]">
                Starts a new attempt on the original quiz.
              </p>
            </div>
          </CardHeader>
          <div className="divide-y divide-[var(--rule)]">
            {group.questions.map((question) => (
              <article
                id={`subject-review-${question.id}`}
                key={question.id}
                tabIndex={-1}
                className="space-y-3 p-5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  {question.flagged && (
                    <span
                      className={`${shellStyles.tag} inline-flex items-center gap-1`}
                      style={{ color: "var(--incorrect-ink)" }}
                    >
                      <Flag className="h-3 w-3" aria-hidden />
                      Flagged
                    </span>
                  )}
                  {question.sourceDeleted ? (
                    <span className={shellStyles.tag}>Source deleted</span>
                  ) : (
                    <span
                      className={`${shellStyles.tag} inline-flex items-center gap-1`}
                    >
                      <FileText className="h-3 w-3" aria-hidden />
                      {question.sourceDocument ?? "Source available"}
                      {question.sourcePage !== null
                        ? ` · Page ${question.sourcePage}`
                        : ""}
                    </span>
                  )}
                  {question.topic && (
                    <span className={shellStyles.tag}>{question.topic}</span>
                  )}
                </div>
                {question.sourceDeleted ? (
                  <p className="text-sm text-[var(--ink-soft)]">
                    This question’s source was deleted. Its result remains part
                    of the original score.
                  </p>
                ) : (
                  <>
                    <h2 className="font-medium leading-6">{question.stem}</h2>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {question.choices.map((choice) => {
                        const correct = question.correct.includes(choice.id);
                        const selected =
                          question.selected?.includes(choice.id) ?? false;
                        const wrongPick = selected && !correct;
                        return (
                          <div
                            key={choice.id}
                            className={cn(
                              "flex items-start gap-2.5 rounded-none border p-3 text-sm",
                              correct &&
                                "border-[var(--correct-ink)] bg-[color-mix(in_srgb,var(--correct-ink)_10%,transparent)]",
                              wrongPick &&
                                "border-[var(--incorrect-ink)] bg-[color-mix(in_srgb,var(--incorrect-ink)_10%,transparent)]",
                              !correct &&
                                !wrongPick &&
                                "border-[var(--rule)]",
                            )}
                          >
                            <span
                              aria-hidden="true"
                              className={cn(
                                "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border text-[11px] font-bold uppercase",
                                correct &&
                                  "border-[var(--correct-ink)] text-[var(--correct-ink)]",
                                wrongPick &&
                                  "border-[var(--incorrect-ink)] text-[var(--incorrect-ink)]",
                                !correct &&
                                  !wrongPick &&
                                  "border-[var(--ink-soft)] text-[var(--ink-soft)]",
                              )}
                              style={{
                                fontFamily:
                                  "var(--font-rubric), sans-serif",
                              }}
                            >
                              {choice.id}
                            </span>
                            <span>
                              {choice.text}
                              {correct && (
                                <span className="ml-2 font-semibold text-[var(--correct-ink)]">
                                  Correct answer
                                </span>
                              )}
                              {selected && (
                                <span
                                  className={cn(
                                    "ml-2 font-medium",
                                    wrongPick
                                      ? "text-[var(--incorrect-ink)]"
                                      : "text-[var(--ink-soft)]",
                                  )}
                                >
                                  Your answer
                                </span>
                              )}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    {question.explanation && (
                      <div className="space-y-1">
                        <p
                          className={`${shellStyles.rubricLabel} text-[var(--signal-ink)]`}
                        >
                          Explanation
                        </p>
                        <p className="text-sm leading-6 text-[var(--ink-soft)]">
                          {question.explanation}
                        </p>
                      </div>
                    )}
                  </>
                )}
              </article>
            ))}
          </div>
        </Card>
      ))}
      <LoadMore onLoadMore={loadMore} hasMore={nextCursor !== null} />
      <p className="sr-only" aria-live="polite">
        {questions.length} review questions loaded.
      </p>
    </div>
  );
}
