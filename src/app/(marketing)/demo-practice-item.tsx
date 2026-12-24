"use client";

import { useState } from "react";
import { ArrowRight, Check, RotateCcw, X } from "lucide-react";
import type { DemoItemData } from "./demo-items";
import styles from "./demo-practice-item.module.css";

/**
 * Synthetic demo item. By default it starts in the answered state to
 * mirror a completed practice item, and its action button resets it so
 * visitors can answer it themselves. The hero carousel instead passes
 * `startsAnswered={false}` + `onAction` so the button loads the next
 * demo item (unanswered) rather than retrying the same one.
 */
export function DemoPracticeItem({
  item,
  showCaption = false,
  startsAnswered = true,
  actionLabel = "Try the item again",
  actionAriaLabel,
  onAction,
  animateOnMount = false,
}: {
  item: DemoItemData;
  showCaption?: boolean;
  startsAnswered?: boolean;
  actionLabel?: string;
  actionAriaLabel?: string;
  onAction?: () => void;
  animateOnMount?: boolean;
}) {
  const [selected, setSelected] = useState<string | null>(
    startsAnswered ? item.correctId : null,
  );

  const answered = selected !== null;
  const isCorrect = selected === item.correctId;

  return (
    <>
      <div
        className={`${styles.stack} relative mx-auto w-full max-w-lg px-3 py-4 sm:px-6`}
      >
        {/* Stacked sheets behind the demo card */}
        <div
          aria-hidden="true"
          className={`${styles.sheetBack} absolute inset-x-5 top-2 bottom-6 bg-[#e9dfc9] shadow-lg sm:inset-x-8`}
        >
          <p className="px-6 pt-3 font-mono text-[9px] font-medium tracking-[0.18em] text-[#17201b]/40 uppercase">
            Lecture notes
          </p>
        </div>
        <div
          aria-hidden="true"
          className={`${styles.sheetMid} absolute inset-x-4 top-4 bottom-3 bg-[#f3ecda] shadow-md sm:inset-x-6`}
        />

        <div
          className={`${styles.card} ${animateOnMount ? styles.cardIn : ""} relative bg-[#fffdf7] p-5 text-[#17201b] shadow-[0_24px_50px_-12px_rgba(0,0,0,0.45)] sm:p-6`}
        >
          <div className="flex items-baseline justify-between gap-4 border-b border-[#17201b] pb-2.5">
            <p className="font-mono text-[10px] font-semibold tracking-[0.22em] uppercase">
              Practice item · Demo
            </p>
            <p className="font-mono text-[10px] tabular-nums text-[#17201b]/60">
              {item.position}
            </p>
          </div>

          <p className="mt-3 font-heading text-xl leading-snug font-semibold">
            {item.stem}
          </p>

          <div
            className="mt-4 space-y-2"
            role="group"
            aria-label={`${item.position} demo question options`}
          >
            {item.options.map((option) => {
              const isAnswer = option.id === item.correctId;
              const isSelected = selected === option.id;
              const showCorrect = answered && isAnswer;
              const showWrong = answered && isSelected && !isAnswer;

              return (
                <button
                  key={option.id}
                  type="button"
                  disabled={answered}
                  onClick={() => setSelected(option.id)}
                  aria-pressed={isSelected}
                  className={[
                    "flex w-full items-start gap-3 border px-3 py-2 text-left text-sm leading-snug transition-colors",
                    "focus-visible:ring-2 focus-visible:ring-[#1d5c4d] focus-visible:outline-none",
                    showCorrect
                      ? "border-[#1d5c4d] bg-[#dcefe4] font-medium"
                      : showWrong
                        ? "border-[#b3352b] bg-[#f9e3e0]"
                        : "border-[#d9d2bf] bg-white hover:border-[#1d5c4d]/60 hover:bg-[#f3ecda]/60",
                    answered ? "cursor-default" : "cursor-pointer",
                  ].join(" ")}
                >
                  <span
                    aria-hidden="true"
                    className={[
                      "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border font-mono text-[10px] font-semibold",
                      showCorrect
                        ? `${styles.checkPop} border-[#1d5c4d] bg-[#1d5c4d] text-white`
                        : showWrong
                          ? "border-[#b3352b] bg-[#b3352b] text-white"
                          : "border-[#b9b09a] bg-[#fffdf7] text-[#17201b]/70",
                    ].join(" ")}
                  >
                    {showCorrect ? (
                      <Check className="h-3 w-3" strokeWidth={3} />
                    ) : showWrong ? (
                      <X className="h-3 w-3" strokeWidth={3} />
                    ) : (
                      option.id
                    )}
                  </span>
                  <span>
                    <span className="sr-only">Option {option.id}: </span>
                    {option.text}
                    {showCorrect && (
                      <span className="sr-only"> (correct answer)</span>
                    )}
                    {showWrong && (
                      <span className="sr-only"> (your answer)</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => (onAction ? onAction() : setSelected(null))}
            aria-label={
              actionAriaLabel ?? `Try the ${item.position} demo item again`
            }
            className="mt-4 inline-flex items-center gap-2 border border-[#17201b] px-4 py-2.5 text-xs font-semibold tracking-[0.14em] uppercase transition-colors hover:bg-[#17201b] hover:text-[#fffdf7] focus-visible:ring-2 focus-visible:ring-[#1d5c4d] focus-visible:outline-none focus-visible:ring-offset-2"
          >
            {onAction ? (
              <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
            ) : (
              <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
            )}
            {actionLabel}
          </button>

          <p aria-live="polite" className="mt-3 text-xs text-[#17201b]/70">
            {!answered
              ? "Choose an answer to see the explanation."
              : isCorrect
                ? "Correct — the mechanism is marked in the explanation below."
                : "Not quite — the correct mechanism is marked in the explanation below."}
          </p>

          {answered && (
            <div className={styles.answerIn}>
              <div className="mt-4 border-t border-[#17201b]/15 pt-3">
                <p className="font-mono text-[10px] font-semibold tracking-[0.22em] uppercase">
                  Explanation
                </p>
                <p className="mt-2.5 text-sm leading-6 text-[#17201b]/85">
                  {item.explanation.before}{" "}
                  <mark className="bg-[#f2cf5b]/80 px-0.5 text-inherit">
                    {item.explanation.highlight}
                  </mark>
                  {item.explanation.after}
                </p>
              </div>

              <p className="mt-4 flex flex-wrap items-baseline gap-x-2 text-xs text-[#17201b]/60">
                <span className="font-mono text-[10px] font-semibold tracking-[0.18em] text-[#17201b] uppercase">
                  Source
                </span>
                {item.source}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Below the paper stack, on the dark hero background — placing it
          inside the stack left cream text on the cream sheets. */}
      {showCaption && (
        <p className="relative z-10 mx-auto mt-4 w-full max-w-lg px-5 text-xs leading-5 text-[#f5efe0]/85 sm:px-8">
          The item above is a synthetic demonstration. Your items are generated
          from the files you upload.
        </p>
      )}
    </>
  );
}
