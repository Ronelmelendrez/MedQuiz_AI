"use client";

import { useState, useTransition } from "react";
import { Button } from "@/shared/ui/button";
import { reportQuestionAction } from "../actions/reportQuestion";
import type { ReviewItem } from "../repositories/resultsRepository";

type ResultsViewProps = {
  sessionId: string;
  score: number;
  correct: number;
  total: number;
  items: ReviewItem[];
  missed: ReviewItem[];
  topicBreakdown: Array<{ topic: string; score: number }>;
  sourcePassages: Array<{
    id: string;
    page: number | null;
    content: string;
  }>;
};

export function ResultsView({
  sessionId,
  score,
  correct,
  total,
  items,
  missed,
  topicBreakdown,
  sourcePassages,
}: ResultsViewProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [reportStatus, setReportStatus] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const item = items[activeIndex];

  function report(questionId: string) {
    setReportStatus(null);
    startTransition(async () => {
      const result = await reportQuestionAction({
        questionId,
        reason: "wrong-answer",
      });
      setReportStatus(
        result.ok ? "Question reported. Thank you." : result.error.message,
      );
    });
  }

  const weakTopics = topicBreakdown.slice(0, 3);

  return (
    <div className="space-y-8">
      <section className="grid gap-6 md:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          <p className="font-mono text-xs uppercase text-muted-foreground">
            Results
          </p>
          <h1 className="mt-2 font-heading text-3xl">
            {score >= 80
              ? "Strong performance"
              : score >= 60
                ? "A clear study path"
                : "Start with your weakest topics"}
          </h1>
          <p className="mt-3 text-lg text-muted-foreground">
            You answered <strong className="text-foreground">{correct}</strong>{" "}
            of <strong className="text-foreground">{total}</strong> correctly.
          </p>
        </div>
        <div className="rounded-[10px] border bg-card p-6">
          <p className="font-mono text-xs uppercase text-muted-foreground">
            Score
          </p>
          <p className="mt-2 font-mono text-5xl">{score}%</p>
        </div>
      </section>

      {weakTopics.length > 0 && (
        <section>
          <h2 className="font-heading text-xl">Topic breakdown</h2>
          <div className="mt-4 space-y-3">
            {topicBreakdown.map((topic) => (
              <div key={topic.topic}>
                <div className="mb-1 flex justify-between text-sm">
                  <span>{topic.topic}</span>
                  <span className="font-mono">{topic.score}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full bg-primary"
                    style={{ width: `${topic.score}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {item ? (
        <section>
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 className="font-heading text-xl">Review every item</h2>
            <p className="font-mono text-xs text-muted-foreground">
              {activeIndex + 1} / {items.length}
            </p>
          </div>
          <article className="rounded-[10px] border bg-card p-5 sm:p-6">
            <p className="font-heading text-lg leading-8">{item.stem}</p>
            <div className="mt-5 space-y-2">
              {item.choices.map((choice) => {
                const isCorrect = choice.id === item.correct;
                const isSelected = choice.id === item.selected;
                return (
                  <div
                    key={choice.id}
                    className={`rounded-[6px] border px-4 py-3 ${
                      isCorrect
                        ? "border-[hsl(var(--correct))] bg-[hsl(var(--correct)/0.08)]"
                        : isSelected
                          ? "border-[hsl(var(--incorrect))] bg-[hsl(var(--incorrect)/0.08)]"
                          : "border-border"
                    }`}
                  >
                    <span className="mr-3 font-mono text-xs">{choice.id}</span>
                    {choice.text}
                    {isCorrect && (
                      <span className="ml-2 text-xs text-[hsl(var(--correct))]">
                        Correct
                      </span>
                    )}
                    {isSelected && !isCorrect && (
                      <span className="ml-2 text-xs text-[hsl(var(--incorrect))]">
                        Your answer
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-5 border-t pt-5">
              <p className="text-sm font-semibold">Explanation</p>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {item.explanation}
              </p>
              {item.distractorNotes[item.selected ?? ""] && (
                <p className="mt-3 text-sm text-muted-foreground">
                  Why not: {item.distractorNotes[item.selected ?? ""]}
                </p>
              )}
              {item.sourceChunkIds.length > 0 && (
                <div className="mt-4 space-y-2">
                  {sourcePassages
                    .filter((passage) =>
                      item.sourceChunkIds.includes(passage.id),
                    )
                    .map((passage) => (
                      <aside
                        key={passage.id}
                        className="rounded-[6px] border-l-2 border-primary bg-secondary px-4 py-3"
                      >
                        <p className="font-mono text-xs text-muted-foreground">
                          Source passage
                          {passage.page ? ` · Page ${passage.page}` : ""}
                        </p>
                        <p className="mt-2 text-sm leading-6">
                          {passage.content}
                        </p>
                      </aside>
                    ))}
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-wrap justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={activeIndex === 0}
                onClick={() => setActiveIndex((index) => index - 1)}
              >
                Previous
              </Button>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => report(item.questionId)}
                >
                  Report question
                </Button>
                {activeIndex < items.length - 1 && (
                  <Button
                    type="button"
                    onClick={() => setActiveIndex((index) => index + 1)}
                  >
                    Next
                  </Button>
                )}
              </div>
            </div>
            {reportStatus && (
              <p className="mt-3 text-sm text-muted-foreground" role="status">
                {reportStatus}
              </p>
            )}
          </article>
        </section>
      ) : (
        <p className="text-muted-foreground">
          No reviewed answers are available for this session.
        </p>
      )}

      {missed.length > 0 && (
        <section>
          <h2 className="font-heading text-xl">Missed questions</h2>
          <div className="mt-3 rounded-[10px] border">
            {missed.map((item) => (
              <div
                key={item.questionId}
                className="border-b px-4 py-3 last:border-b-0"
              >
                <p className="line-clamp-2 text-sm">{item.stem}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <p className="font-mono text-xs text-muted-foreground">
        Session {sessionId}
      </p>
    </div>
  );
}
