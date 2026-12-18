"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { SubjectQuiz } from "../queries/getSubjectWorkspace";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Card, CardContent } from "@/shared/ui/card";
import { RetakeQuizButton } from "./RetakeQuizButton";
import { LoadMore } from "@/shared/ui/load-more";
import { loadSubjectQuizzesAction } from "../actions/loadSubjectLists";

function formatScore(score: number | null) {
  return score === null ? "—" : `${Math.round(score)}%`;
}

export function SubjectQuizzesView({
  slug,
  subjectId,
  quizzes: initialQuizzes,
  initialNextCursor,
}: {
  slug: string;
  subjectId: string;
  quizzes: SubjectQuiz[];
  initialNextCursor: string | null;
}) {
  const [quizzes, setQuizzes] = useState(initialQuizzes);
  const [nextCursor, setNextCursor] = useState(initialNextCursor);
  const [error, setError] = useState<string | null>(null);

  async function loadMore() {
    setError(null);
    const result = await loadSubjectQuizzesAction({
      subjectId,
      cursor: nextCursor,
      limit: 20,
    });
    if (!result.ok) {
      setError(result.error.message);
      return false;
    }

    setQuizzes((current) => {
      const ids = new Set(current.map((quiz) => quiz.id));
      return [
        ...current,
        ...result.value.items.filter((quiz) => !ids.has(quiz.id)),
      ];
    });
    setNextCursor(result.value.nextCursor);

    const first = result.value.items[0];
    if (first) {
      window.requestAnimationFrame(() =>
        document.getElementById(`subject-quiz-${first.id}`)?.focus(),
      );
    }
    return true;
  }

  if (quizzes.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-start gap-3 py-8">
          <p className="font-medium">No quizzes yet.</p>
          <p className="text-sm text-muted-foreground">
            Generate your first from a topic.
          </p>
          <Button asChild size="sm">
            <Link href={`/subjects/${slug}/topics`}>
              Browse topics <ArrowRight />
            </Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {error && (
        <p
          className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
          role="alert"
        >
          {error}
        </p>
      )}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[52rem] text-left text-sm">
          <thead className="border-b bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th scope="col" className="px-5 py-3 font-medium">
                Quiz
              </th>
              <th scope="col" className="px-5 py-3 font-medium">
                Questions
              </th>
              <th scope="col" className="px-5 py-3 font-medium">
                Attempts
              </th>
              <th scope="col" className="px-5 py-3 font-medium">
                Latest
              </th>
              <th scope="col" className="px-5 py-3 font-medium">
                Best
              </th>
              <th scope="col" className="px-5 py-3">
                <span className="sr-only">Retake</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {quizzes.map((quiz) => (
              <tr
                id={`subject-quiz-${quiz.id}`}
                key={quiz.id}
                tabIndex={-1}
              >
                <th scope="row" className="px-5 py-4 font-medium">
                  <p>
                    {quiz.name?.trim() || `${quiz.questionCount}-question quiz`}
                  </p>
                  <p className="mt-1 text-xs font-normal text-muted-foreground">
                    {quiz.topicDeleted
                      ? "Topic deleted"
                      : (quiz.topicName ?? "All topics")}
                  </p>
                </th>
                <td className="px-5 py-4 tabular-nums">{quiz.questionCount}</td>
                <td className="px-5 py-4 tabular-nums">{quiz.attemptCount}</td>
                <td className="px-5 py-4">
                  <Badge variant="secondary" className="tabular-nums">
                    {formatScore(quiz.latestScore)}
                  </Badge>
                </td>
                <td className="px-5 py-4 tabular-nums">
                  {formatScore(quiz.bestScore)}
                </td>
                <td className="px-5 py-4 text-right">
                  <RetakeQuizButton
                    configId={quiz.id}
                    jobId={quiz.latestJobId}
                    label={quiz.attemptCount > 0 ? "Retake quiz" : "Start quiz"}
                  />
                </td>
              </tr>
            ))}
          </tbody>
          </table>
        </div>
      </Card>
      <LoadMore onLoadMore={loadMore} hasMore={nextCursor !== null} />
      <p className="sr-only" aria-live="polite">
        {quizzes.length} quizzes loaded.
      </p>
    </div>
  );
}
