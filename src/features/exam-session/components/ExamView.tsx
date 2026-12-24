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
    <div className="grid gap-6 lg:grid-cols-[minmax(0,720px)_220px] lg:justify-center">
      <section>
        <div className="mb-5 flex items-center justify-between gap-4 border-b pb-4">
          <p className="font-mono text-xs uppercase text-muted-foreground">
            Question {currentIndex + 1} of {questions.length}
          </p>
          <div
            role="timer"
            aria-label={
              remainingSeconds === null
                ? "No time limit"
                : `Time remaining ${timer}`
            }
            className={`flex shrink-0 items-center gap-2 rounded-md border px-3 py-1.5 ${
              isLowTime
                ? "border-destructive/40 bg-destructive/5 text-destructive"
                : "border-border bg-card text-foreground"
            }`}
          >
            <Timer className="h-4 w-4" aria-hidden="true" />
            <span className="text-xs text-muted-foreground">Time left</span>
            <span className="font-mono text-sm font-semibold tabular-nums">
              {timer}
            </span>
          </div>
        </div>
        <h1 className="max-w-[68ch] font-heading text-xl leading-[30px] sm:text-[22px]">
          {question.stem}
        </h1>
        {question.answerMode === "multiple" && (
          <p className="mt-2 text-sm text-muted-foreground">
            Select all that apply.
          </p>
        )}

        <div className="mt-6 space-y-3">
          {question.choices.map((choice) => {
            const isStruck = struck[question.id]?.includes(choice.id);
            const isSelected = answer.selected?.includes(choice.id) ?? false;
            return (
              <div
                key={choice.id}
                className={`grid grid-cols-[minmax(0,1fr)_44px] items-stretch overflow-hidden rounded-xl border transition-colors ${
                  isSelected
                    ? "border-primary bg-primary/5 shadow-sm"
                    : "border-border bg-card hover:border-primary/40 hover:bg-muted/30"
                }`}
              >
                <button
                  type="button"
                  className="flex min-w-0 items-start gap-4 px-4 py-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-5"
                  onClick={() => selectChoice(choice.id)}
                  aria-pressed={isSelected}
                  aria-label={`${question.answerMode === "multiple" ? "Toggle" : "Choose"} option ${choice.id}: ${choice.text}`}
                >
                  <span
                    aria-hidden="true"
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-semibold transition-colors ${
                      isSelected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-muted text-muted-foreground"
                    }`}
                  >
                    {choice.id}
                  </span>
                  <span
                    className={`min-w-0 pt-1 text-sm leading-6 ${
                      isStruck
                        ? "text-muted-foreground line-through"
                        : "text-foreground"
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
                  className={`m-1 flex min-h-10 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
                    isStruck
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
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

        <div className="mt-6 flex items-center justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={() => updateAnswer({ flagged: !answer.flagged })}
          >
            <Flag className="h-4 w-4" />
            {answer.flagged ? "Flagged" : "Flag"}
          </Button>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((index) => index - 1)}
            >
              Previous
            </Button>
            {currentIndex < questions.length - 1 ? (
              <Button
                type="button"
                onClick={() => setCurrentIndex((index) => index + 1)}
              >
                Next
              </Button>
            ) : (
              <Button type="button" onClick={submit}>
                Submit exam
              </Button>
            )}
          </div>
        </div>

        {saveError && (
          <p className="mt-3 text-sm text-destructive" role="alert">
            {saveError}
          </p>
        )}
      </section>

      <aside className="lg:border-l lg:pl-6">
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
                    ? "border-primary bg-primary text-primary-foreground shadow-sm"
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
  );
}
