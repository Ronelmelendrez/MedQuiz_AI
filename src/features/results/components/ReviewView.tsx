"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { notify } from "@/shared/ui/toast";
import { reportQuestionAction } from "../actions/reportQuestion";
import type { ReviewItem } from "../repositories/resultsRepository";
import { PageHeader } from "@/shared/ui/page-header";
import { OrbitLoader } from "@/shared/ui/orbit-loader";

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
        <section>
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 className="font-heading text-xl">Question review</h2>
            <p className="font-mono text-xs text-muted-foreground">
              {activeIndex + 1} / {items.length}
            </p>
          </div>
          <article
            aria-busy={isPending}
            className="rounded-[10px] border bg-card p-5 sm:p-6"
          >
            {item.sourceDeleted ? (
              <div className="rounded-lg border border-dashed bg-muted/40 p-5">
                <p className="font-semibold">Source deleted</p>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  The related question and source content were removed. This
                  item’s result remains included in your original exam score.
                </p>
              </div>
            ) : (
              <>
                <p className="font-heading text-lg leading-8">{item.stem}</p>
                <div className="mt-5 space-y-2">
                  {item.choices.map((choice) => {
                    const isCorrect = item.correct.includes(choice.id);
                    const isSelected =
                      item.selected?.includes(choice.id) ?? false;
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
                        <span className="mr-3 font-mono text-xs">
                          {choice.id}
                        </span>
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
                    <p className="mt-4 font-mono text-xs text-muted-foreground">
                      Source: {item.sourceDocument ?? "Uploaded material"}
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
                {!item.sourceDeleted && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => report(item.questionId)}
                  >
                    {isPending ? "Reporting..." : "Report question"}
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
            {isPending && (
              <div
                role="status"
                aria-live="polite"
                className="mt-4 flex items-center gap-3 rounded-lg bg-muted/40 p-3"
              >
                <OrbitLoader size={40} />
                <span className="text-sm font-medium">
                  Reporting question...
                </span>
              </div>
            )}
            {reportStatus && (
              <p className="mt-3 text-sm text-destructive" role="alert">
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

      <p className="font-mono text-xs text-muted-foreground">
        Session {sessionId}
      </p>
    </div>
  );
}
