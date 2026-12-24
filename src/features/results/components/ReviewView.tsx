"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, Check } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { notify } from "@/shared/ui/toast";
import { reportQuestionAction } from "../actions/reportQuestion";
import type { ReviewItem } from "../repositories/resultsRepository";
import { PageHeader } from "@/shared/ui/page-header";

type ReviewViewProps = {
  sessionId: string;
  attemptLabel: string;
  items: ReviewItem[];
  sourcePassages: Array<{
    id: string;
    page: number | null;
    content: string;
    section: string | null;
  }>;
};

export function ReviewView({
  sessionId,
  attemptLabel,
  items,
  sourcePassages,
}: ReviewViewProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [reportStatus, setReportStatus] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const item = items[activeIndex];
  const explanationWords = item?.explanation.trim().split(/\s+/) ?? [];
  const hasLongExplanation = explanationWords.length > 75;
  const explanationPreview = hasLongExplanation
    ? `${explanationWords.slice(0, 75).join(" ")}…`
    : item?.explanation;

  function report(questionId: string) {
    setReportStatus(null);
    startTransition(async () => {
      const result = await reportQuestionAction({
        questionId,
        reason: "wrong-answer",
      });
      if (result.ok) {
        notify.success("Question reported. Thank you.");
        return;
      }
      setReportStatus(result.error.message);
    });
  }

  return (
    <div className="space-y-8">
      <PageHeader
        breadcrumb={[
          { label: "History", href: "/history" },
          { label: attemptLabel, href: `/results/${sessionId}` },
          { label: "Review" },
        ]}
        title="Review every answer"
        actions={
          <Button asChild variant="outline" className="shrink-0">
            <Link href={`/results/${sessionId}`}>
              <ArrowLeft />
              Back to results
            </Link>
          </Button>
        }
      />
      <p className="-mt-5 max-w-2xl text-muted-foreground">
        Compare your response with the correct answer, rationale, and the
        specific source page supporting each question.
      </p>

      {item ? (
        <section className="mx-auto w-full max-w-4xl">
          <h2 className="sr-only">Question review</h2>
          <div className="relative px-1 pb-1 sm:px-2">
            <div
              aria-hidden="true"
              className="absolute inset-3 rotate-[-1deg] rounded-md border bg-muted/60 shadow-sm"
            />
            <article className="relative rounded-md border bg-card p-5 shadow-lg sm:p-8">
              <div className="flex items-center justify-between gap-3 border-b border-border/80 pb-3">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                  Practice item · review
                </p>
                <p
                  aria-label={`Question ${activeIndex + 1} of ${items.length}`}
                  className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground"
                >
                  {String(activeIndex + 1).padStart(2, "0")} /{" "}
                  {String(items.length).padStart(2, "0")}
                </p>
              </div>

              {item.sourceDeleted ? (
                <div className="mt-5 rounded-lg border border-dashed bg-muted/40 p-5">
                  <p className="font-semibold">Source deleted</p>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    The related question and source content were removed. This
                    item’s result remains included in your original exam score.
                  </p>
                </div>
              ) : (
                <>
                  <p className="mt-5 font-heading text-xl leading-8 sm:text-2xl">
                    {item.stem}
                  </p>
                  {item.answerMode === "multiple" && (
                    <p className="mt-2 text-sm text-muted-foreground">
                      Select all that apply.
                    </p>
                  )}
                  <div className="mt-6 space-y-2.5">
                    {item.choices.map((choice) => {
                      const isCorrect = item.correct.includes(choice.id);
                      const isSelected =
                        item.selected?.includes(choice.id) ?? false;
                      return (
                        <div
                          key={choice.id}
                          className={`flex min-w-0 items-start gap-3 rounded-sm border px-3 py-3 transition-colors sm:gap-4 sm:px-4 ${
                            isCorrect
                              ? "border-correct/50 bg-correct/10"
                              : isSelected
                                ? "border-destructive/40 bg-destructive/5"
                                : "border-border bg-background/70"
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border font-mono text-xs font-semibold ${
                              isCorrect
                                ? "border-correct/50 bg-correct/10 text-correct"
                                : isSelected
                                  ? "border-destructive/40 bg-destructive/10 text-destructive"
                                  : "border-border bg-card text-muted-foreground"
                            }`}
                          >
                            {choice.id}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm leading-6">{choice.text}</p>
                            {(isSelected || isCorrect) && (
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {isSelected && (
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium ${
                                      isCorrect
                                        ? "bg-primary/10 text-primary"
                                        : "bg-destructive/10 text-destructive"
                                    }`}
                                  >
                                    {!isCorrect && (
                                      <AlertCircle
                                        aria-hidden="true"
                                        className="h-3.5 w-3.5"
                                      />
                                    )}
                                    Your answer
                                  </span>
                                )}
                                {isCorrect && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-correct/10 px-2 py-1 text-xs font-medium text-correct">
                                    <Check
                                      aria-hidden="true"
                                      className="h-3.5 w-3.5"
                                    />
                                    {isSelected ? "Correct" : "Correct answer"}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-5 border-t pt-5">
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                      Explanation
                    </p>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">
                      {explanationPreview}
                    </p>
                    {hasLongExplanation && (
                      <details className="mt-2">
                        <summary className="cursor-pointer text-sm font-medium text-primary">
                          Show full explanation
                        </summary>
                        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                          {item.explanation}
                        </p>
                      </details>
                    )}
                    {item.selected
                      ?.filter((choiceId) => !item.correct.includes(choiceId))
                      .map((choiceId) =>
                        item.distractorNotes[choiceId] ? (
                          <p
                            key={choiceId}
                            className="mt-3 text-sm text-muted-foreground"
                          >
                            Why not {choiceId}: {item.distractorNotes[choiceId]}
                          </p>
                        ) : null,
                      )}
                    {item.sourceDocument || item.sourcePage !== null ? (
                      <p className="mt-5 border-t border-border/80 pt-4 font-mono text-xs text-muted-foreground">
                        <span className="mr-2 font-semibold uppercase tracking-wide">
                          Source
                        </span>
                        {item.sourceDocument ?? "Uploaded material"}
                        {item.sourcePage !== null
                          ? ` · Page ${item.sourcePage}`
                          : ""}
                      </p>
                    ) : null}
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
                                Supporting passage
                                {passage.page
                                  ? ` · Page ${passage.page}`
                                  : passage.section
                                    ? ` · Section ${passage.section}`
                                    : ""}
                              </p>
                              <details className="mt-2">
                                <summary className="cursor-pointer text-sm font-medium text-primary">
                                  View cited passage
                                </summary>
                                <p className="mt-2 whitespace-pre-wrap text-sm leading-6">
                                  {passage.content}
                                </p>
                              </details>
                            </aside>
                          ))}
                      </div>
                    )}
                    {item.sourceChunkIds.length === 0 &&
                      !item.sourceDocument &&
                      item.sourcePage === null && (
                        <p className="mt-4 text-sm text-muted-foreground">
                          No source citation is available for this question.
                        </p>
                      )}
                  </div>
                </>
              )}

              <div className="mt-6 flex flex-wrap justify-between gap-3 border-t pt-4">
                <Button
                  type="button"
                  variant="outline"
                  disabled={activeIndex === 0}
                  onClick={() => setActiveIndex((index) => index - 1)}
                >
                  Previous
                </Button>
                <div className="flex gap-2">
                  {!item.sourceDeleted && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isPending}
                      onClick={() => report(item.questionId)}
                    >
                      Report question
                    </Button>
                  )}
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
                <p className="mt-3 text-sm text-destructive" role="alert">
                  {reportStatus}
                </p>
              )}
            </article>
          </div>
        </section>
      ) : (
        <p className="text-muted-foreground">
          No reviewed answers are available for this session.
        </p>
      )}

      <p className="font-mono text-xs text-muted-foreground">
        Session {sessionId}
      </p>
    </div>
  );
}
