"use client";

import { useState } from "react";
import { Flag, FileText } from "lucide-react";
import type {
  SubjectReviewFilterOptions,
  SubjectReviewQuestion,
} from "../queries/getSubjectWorkspace";
import { Badge } from "@/shared/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";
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
    <div className="flex flex-wrap items-end gap-3 rounded-lg border p-4">
      <div className="grid gap-1.5">
        <Label htmlFor="review-topic-filter">Topic</Label>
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
          className="h-9 min-w-44 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
        <Label htmlFor="review-quiz-count-filter">Quiz questions</Label>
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
          className="h-9 min-w-44 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
        <Label htmlFor="review-status-filter">Status</Label>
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
          className="h-9 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
            className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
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
        <Card>
          <CardContent className="py-8">
            <p className="font-medium">No questions need review.</p>
            <p className="mt-1 text-sm text-muted-foreground">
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
          className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
          role="alert"
        >
          {error}
        </p>
      )}
      <p className="text-sm text-muted-foreground">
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
        <Card key={`${group.quizId}:${group.jobId}`}>
          <CardHeader className="flex flex-col justify-between gap-3 border-b sm:flex-row sm:items-center">
            <div>
              <CardTitle className="text-base">
                {group.quizName?.trim() || "Quiz"}
              </CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                {group.questions.length} question
                {group.questions.length === 1 ? "" : "s"} to revisit
              </p>
            </div>
            <div>
              <RetakeQuizButton configId={group.quizId} jobId={group.jobId} />
              <p className="mt-1 text-xs text-muted-foreground">
                Starts a new attempt on the original quiz.
              </p>
            </div>
          </CardHeader>
          <div className="divide-y">
            {group.questions.map((question) => (
              <article
                id={`subject-review-${question.id}`}
                key={question.id}
                tabIndex={-1}
                className="space-y-3 p-5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  {question.flagged && (
                    <Badge variant="outline" className="gap-1">
                      <Flag className="h-3 w-3" aria-hidden />
                      Flagged
                    </Badge>
                  )}
                  {question.sourceDeleted ? (
                    <Badge variant="secondary">Source deleted</Badge>
                  ) : (
                    <Badge variant="outline" className="gap-1">
                      <FileText className="h-3 w-3" aria-hidden />
                      {question.sourceDocument ?? "Source available"}
                      {question.sourcePage !== null
                        ? ` · Page ${question.sourcePage}`
                        : ""}
                    </Badge>
                  )}
                  {question.topic && (
                    <Badge variant="outline">{question.topic}</Badge>
                  )}
                </div>
                {question.sourceDeleted ? (
                  <p className="text-sm text-muted-foreground">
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
                        return (
                          <div
                            key={choice.id}
                            className="rounded-md border p-3 text-sm"
                          >
                            <span className="mr-2 font-mono text-xs">
                              {choice.id}
                            </span>
                            {choice.text}
                            {correct && (
                              <span className="ml-2 font-medium">
                                Correct answer
                              </span>
                            )}
                            {selected && (
                              <span className="ml-2 text-muted-foreground">
                                Your answer
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    {question.explanation && (
                      <p className="text-sm leading-6 text-muted-foreground">
                        {question.explanation}
                      </p>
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
