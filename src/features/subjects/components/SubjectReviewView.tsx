"use client";

import { useState } from "react";
import { Flag, FileText } from "lucide-react";
import type { SubjectReviewQuestion } from "../queries/getSubjectWorkspace";
import { Badge } from "@/shared/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";
import { RetakeQuizButton } from "./RetakeQuizButton";
import { LoadMore } from "@/shared/ui/load-more";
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

export function SubjectReviewView({
  subjectId,
  questions: initialQuestions,
  initialNextCursor,
}: {
  subjectId: string;
  questions: SubjectReviewQuestion[];
  initialNextCursor: string | null;
}) {
  const [questions, setQuestions] = useState(initialQuestions);
  const [nextCursor, setNextCursor] = useState(initialNextCursor);
  const [error, setError] = useState<string | null>(null);
  const groups = groupByQuiz(questions);

  async function loadMore() {
    setError(null);
    const result = await loadSubjectReviewAction({
      subjectId,
      cursor: nextCursor,
      limit: 20,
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

  if (groups.length === 0) {
    return (
      <Card>
        <CardContent className="py-8">
          <p className="font-medium">No questions need review.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Missed or flagged questions appear here until a later submitted
            answer is correct and unflagged.
          </p>
        </CardContent>
      </Card>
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
