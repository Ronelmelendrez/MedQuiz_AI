"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleMinus, Flag, Timer } from "lucide-react";
import { Button } from "@/shared/ui/button";
import type { StoredQuestion } from "@/features/quiz-generation";
import type { ExamAnswer } from "../schemas/exam";
import { autosaveAnswerAction, submitExamAction } from "../actions/examActions";
import { formatRemainingExamTime } from "../services/exam-time";

type ExamViewProps = {
  sessionId: string;
  questions: StoredQuestion[];
  initialAnswers: ExamAnswer[];
  initialRemainingSeconds: number | null;
};

export function ExamView({
  sessionId,
  questions,
  initialAnswers,
  initialRemainingSeconds,
}: ExamViewProps) {
  const router = useRouter();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, ExamAnswer>>(
    Object.fromEntries(
      initialAnswers.map((answer) => [answer.questionId, answer]),
    ),
  );
  const [struck, setStruck] = useState<Record<string, string[]>>({});
  const [remainingSeconds, setRemainingSeconds] = useState(
    initialRemainingSeconds,
  );
  const [saveError, setSaveError] = useState<string | null>(null);
  const timeRef = useRef(0);
  const submittedRef = useRef(false);

  const question = questions[currentIndex];

  const answeredCount = useMemo(
    () =>
      Object.values(answers).filter(
        (answer) => (answer.selected?.length ?? 0) > 0,
      ).length,
    [answers],
  );

  function getAnswer(questionId: string) {
    return (
      answers[questionId] ?? {
        questionId,
        selected: null,
        flagged: false,
        timeSpent: 0,
      }
    );
  }

  async function persistAnswer(questionId: string, next: ExamAnswer) {
    setSaveError(null);
    const result = await autosaveAnswerAction({
      sessionId,
      questionId,
      selected: next.selected,
      flagged: next.flagged,
      timeSpent: next.timeSpent,
    });
    if (!result.ok) setSaveError(result.error.message);
  }

  function updateAnswer(updates: Partial<ExamAnswer>) {
    if (!question) return;
    const current = getAnswer(question.id);
    const next = {
      ...current,
      ...updates,
      timeSpent: current.timeSpent + timeRef.current,
    };
    timeRef.current = 0;
    setAnswers((currentAnswers) => ({
      ...currentAnswers,
      [question.id]: next,
    }));
    void persistAnswer(question.id, next);
  }

  function selectChoice(choiceId: string) {
    if (!question) return;
    if (question.answerMode === "single") {
      updateAnswer({ selected: [choiceId] });
      return;
    }

    const selected = getAnswer(question.id).selected ?? [];
    const next = selected.includes(choiceId)
      ? selected.filter((id) => id !== choiceId)
      : [...selected, choiceId];
    updateAnswer({ selected: next.length > 0 ? next : null });
  }

  useEffect(() => {
    const ticker = window.setInterval(() => {
      timeRef.current += 1;
      if (initialRemainingSeconds !== null) {
        setRemainingSeconds((current) =>
          current === null ? null : Math.max(0, current - 1),
        );
      }
    }, 1000);
    return () => window.clearInterval(ticker);
  }, [initialRemainingSeconds]);

  useEffect(() => {
    function handleKeyboard(event: KeyboardEvent) {
      if (!question) return;
      const key = event.key.toUpperCase();
      if (["A", "B", "C", "D", "E"].includes(key)) {
        const choice = question.choices.find((option) => option.id === key);
        if (choice) selectChoice(choice.id);
      }
      if (event.key === "Enter") {
        setCurrentIndex((index) => Math.min(questions.length - 1, index + 1));
      }
      if (event.key.toLowerCase() === "f") {
        updateAnswer({ flagged: !getAnswer(question.id).flagged });
      }
    }
    window.addEventListener("keydown", handleKeyboard);
    return () => window.removeEventListener("keydown", handleKeyboard);
  });

  const submit = useCallback(async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    const result = await submitExamAction(sessionId);
    if (!result.ok) {
      setSaveError(result.error.message);
      return;
    }
    router.push(`/results/${sessionId}`);
  }, [router, sessionId]);

  useEffect(() => {
    if (remainingSeconds === 0) {
      void submit();
    }
  }, [remainingSeconds, submit]);

  if (!question) {
    return (
      <div className="rounded-[10px] border p-8">
        <p className="font-heading text-xl">No questions are available</p>
        <p className="mt-2 text-sm text-muted-foreground">
          Generation did not produce any validated questions.
        </p>
      </div>
    );
  }

  const answer = getAnswer(question.id);
  const timer =
    remainingSeconds === null
      ? "No timer"
      : formatRemainingExamTime(remainingSeconds);
  const isLowTime = remainingSeconds !== null && remainingSeconds <= 5 * 60;

  return (
    <div className="-mx-4 -my-8 min-h-[calc(100vh-3rem)] px-4 py-8 sm:-mx-6 sm:-my-10 sm:px-6 sm:py-10">
      <div className="mx-auto grid w-full gap-6 lg:grid-cols-[minmax(0,720px)_220px] lg:justify-center">
        <section className="relative px-3 py-4 sm:px-6">
          <div
            aria-hidden="true"
            className="absolute inset-x-5 top-2 bottom-6 rotate-[-2deg] bg-[#e9dfc9] shadow-lg sm:inset-x-8"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-4 top-4 bottom-3 rotate-[1.4deg] bg-[#f3ecda] shadow-md sm:inset-x-6"
          />
          <article className="relative rotate-[-0.4deg] bg-[#fffdf7] p-5 text-[#17201b] shadow-[0_24px_50px_-12px_rgba(0,0,0,0.45)] sm:p-6">
            <div className="flex items-baseline justify-between gap-4 border-b border-[#17201b] pb-2.5">
              <p className="font-mono text-[10px] font-semibold tracking-[0.22em] uppercase">
                Practice item · Exam
              </p>
              <div className="flex shrink-0 items-baseline gap-3">
                <p
                  aria-label={`Question ${currentIndex + 1} of ${questions.length}`}
                  className="font-mono text-xs font-semibold tabular-nums text-[#17201b]/80"
                >
                  {String(currentIndex + 1).padStart(2, "0")} /{" "}
                  {String(questions.length).padStart(2, "0")}
                </p>
                <div
                  role="timer"
                  aria-label={
                    remainingSeconds === null
                      ? "No time limit"
                      : `Time remaining ${timer}`
                  }
                  className={`flex items-center gap-2 rounded-md border px-3 py-1.5 ${
                    isLowTime
                      ? "border-[#b3352b]/40 bg-[#f9e3e0] text-[#b3352b]"
                      : "border-[#d9d2bf] bg-white text-[#17201b]"
                  }`}
                >
                  <Timer className="h-4 w-4" aria-hidden="true" />
                  <span className="text-xs text-[#17201b]/70">Time left</span>
                  <span className="font-mono text-sm font-semibold tabular-nums">
                    {timer}
                  </span>
                </div>
              </div>
            </div>

            <h1 className="mt-3 font-heading text-xl leading-snug font-semibold">
              {question.stem}
            </h1>
            {question.answerMode === "multiple" && (
              <p className="mt-2 text-sm text-[#17201b]/70">
                Select all that apply.
              </p>
            )}

            <div className="mt-4 space-y-2" role="group" aria-label="Answer options">
              {question.choices.map((choice) => {
                const isStruck = struck[question.id]?.includes(choice.id);
                const isSelected = answer.selected?.includes(choice.id) ?? false;
                return (
                  <div
                    key={choice.id}
                    className={`grid grid-cols-[minmax(0,1fr)_36px] items-stretch border transition-colors ${
                      isSelected
                        ? "border-[#1d5c4d] bg-[#dcefe4]"
                        : "border-[#d9d2bf] bg-white hover:border-[#1d5c4d]/60 hover:bg-[#f3ecda]/60"
                    }`}
                  >
                    <button
                      type="button"
                      className="flex min-w-0 items-start gap-3 px-2.5 py-2 text-left text-sm leading-snug focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1d5c4d]"
                      onClick={() => selectChoice(choice.id)}
                      aria-pressed={isSelected}
                      aria-label={`${question.answerMode === "multiple" ? "Toggle" : "Choose"} option ${choice.id}: ${choice.text}`}
                    >
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border font-mono text-[10px] font-semibold ${
                          isSelected
                            ? "border-[#1d5c4d] bg-[#1d5c4d] text-white"
                            : "border-[#b9b09a] bg-[#fffdf7] text-[#17201b]/70"
                        }`}
                      >
                        {choice.id}
                      </span>
                      <span
                        className={`pt-0.5 ${
                          isStruck
                            ? "text-[#17201b]/50 line-through"
                            : "text-[#17201b]"
                        }`}
                      >
                        {choice.text}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`${isStruck ? "Restore" : "Eliminate"} option ${choice.id}`}
                      aria-pressed={isStruck}
                      title={isStruck ? "Restore option" : "Eliminate option"}
                      className={`m-1 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1d5c4d] ${
                        isStruck
                          ? "bg-[#1d5c4d]/10 text-[#1d5c4d]"
                          : "text-[#17201b]/45 hover:bg-[#f3ecda] hover:text-[#17201b]"
                      }`}
                      onClick={() =>
                        setStruck((current) => ({
                          ...current,
                          [question.id]: isStruck
                            ? (current[question.id] ?? []).filter(
                                (id) => id !== choice.id,
                              )
                            : [...(current[question.id] ?? []), choice.id],
                        }))
                      }
                    >
                      <CircleMinus className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => updateAnswer({ flagged: !answer.flagged })}
                aria-pressed={answer.flagged}
                className={`inline-flex items-center gap-2 border border-[#17201b] px-3 py-2 text-xs font-semibold tracking-[0.12em] uppercase transition-colors hover:bg-[#17201b] hover:text-[#fffdf7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d5c4d] focus-visible:ring-offset-2 focus-visible:ring-offset-[#fffdf7] ${
                  answer.flagged
                    ? "bg-[#17201b] text-[#fffdf7]"
                    : "bg-transparent text-[#17201b]"
                }`}
              >
                <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                {answer.flagged ? "Flagged" : "Flag"}
              </button>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((index) => index - 1)}
                  className="border-[#17201b] bg-transparent text-[#17201b] shadow-none hover:bg-[#17201b] hover:text-[#fffdf7]"
                >
                  Previous
                </Button>
                {currentIndex < questions.length - 1 ? (
                  <Button
                    type="button"
                    onClick={() => setCurrentIndex((index) => index + 1)}
                    className="bg-[#17201b] text-[#fffdf7] shadow-none hover:bg-[#1d5c4d]"
                  >
                    Next
                  </Button>
                ) : (
                  <Button
                    type="button"
                    onClick={submit}
                    className="bg-[#17201b] text-[#fffdf7] shadow-none hover:bg-[#1d5c4d]"
                  >
                    Submit exam
                  </Button>
                )}
              </div>
            </div>

            <p className="mt-3 text-xs text-[#17201b]/70">
              Choose an answer, then continue when you’re ready.
            </p>
            {saveError && (
              <p className="mt-3 text-sm text-[#b3352b]" role="alert">
                {saveError}
              </p>
            )}
          </article>
        </section>

        <aside className="mt-3 text-foreground lg:mt-0 lg:border-l lg:pl-6">
          <p className="font-mono text-xs uppercase text-muted-foreground">
            Question palette
          </p>
          <div className="mt-3 grid grid-cols-5 gap-2 lg:grid-cols-4">
            {questions.map((item, index) => {
              const itemAnswer = getAnswer(item.id);
              const isCurrent = index === currentIndex;
              const isAnswered = (itemAnswer.selected?.length ?? 0) > 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCurrentIndex(index)}
                  className={`h-9 rounded-md border font-mono text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    isCurrent
                      ? "border-primary bg-primary text-primary-foreground"
                      : isAnswered
                        ? "border-correct/50 bg-correct/10 text-foreground hover:bg-correct/20"
                        : "border-border bg-background text-foreground hover:bg-muted"
                  }`}
                  aria-label={`Go to question ${index + 1}, ${isAnswered ? "answered" : "unanswered"}`}
                  aria-current={isCurrent ? "step" : undefined}
                >
                  {index + 1}
                </button>
              );
            })}
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            {answeredCount} of {questions.length} answered
          </p>
        </aside>
      </div>
    </div>
  );
}
