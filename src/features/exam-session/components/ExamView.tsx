"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleMinus, Flag, LoaderCircle, Timer } from "lucide-react";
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

type AnswerSaveState = "saving" | "saved" | "error";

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
  const [answerSaveStates, setAnswerSaveStates] = useState<
    Record<string, AnswerSaveState>
  >({});
  const [remainingSeconds, setRemainingSeconds] = useState(
    initialRemainingSeconds,
  );
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const timeRef = useRef(0);
  const submittedRef = useRef(false);
  const confirmedAnswersRef = useRef(
    Object.fromEntries(
      initialAnswers.map((answer) => [answer.questionId, answer]),
    ),
  );
  const answerSaveVersionsRef = useRef(new Map<string, number>());
  const answerSaveQueuesRef = useRef(new Map<string, Promise<void>>());
  const answerSaveFailuresRef = useRef(new Set<string>());

  const question = questions[currentIndex];

  const answeredCount = useMemo(
    () =>
      Object.values(answers).filter(
        (answer) => (answer.selected?.length ?? 0) > 0,
      ).length,
    [answers],
  );
  const hasPendingAnswerSaves =
    Object.values(answerSaveStates).includes("saving");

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

  function persistAnswer(questionId: string, next: ExamAnswer) {
    const version = (answerSaveVersionsRef.current.get(questionId) ?? 0) + 1;
    answerSaveVersionsRef.current.set(questionId, version);
    answerSaveFailuresRef.current.delete(questionId);
    setAnswerSaveStates((current) => ({
      ...current,
      [questionId]: "saving",
    }));

    const previousSave =
      answerSaveQueuesRef.current.get(questionId) ?? Promise.resolve();
    const queuedSave = previousSave.then(async () => {
      if (answerSaveVersionsRef.current.get(questionId) !== version) return;

      try {
        const result = await autosaveAnswerAction({
          sessionId,
          questionId,
          selected: next.selected,
          flagged: next.flagged,
          timeSpent: next.timeSpent,
        });

        if (result.ok) {
          confirmedAnswersRef.current[questionId] = next;
          if (answerSaveVersionsRef.current.get(questionId) === version) {
            answerSaveFailuresRef.current.delete(questionId);
            setAnswerSaveStates((current) => ({
              ...current,
              [questionId]: "saved",
            }));
            setSaveError(null);
          }
          return;
        }

        if (answerSaveVersionsRef.current.get(questionId) !== version) return;
        answerSaveFailuresRef.current.add(questionId);
        setAnswers((current) => ({
          ...current,
          [questionId]: confirmedAnswersRef.current[questionId] ?? {
            questionId,
            selected: null,
            flagged: false,
            timeSpent: 0,
          },
        }));
        setAnswerSaveStates((current) => ({
          ...current,
          [questionId]: "error",
        }));
        setSaveError(result.error.message);
      } catch {
        if (answerSaveVersionsRef.current.get(questionId) !== version) return;
        answerSaveFailuresRef.current.add(questionId);
        setAnswers((current) => ({
          ...current,
          [questionId]: confirmedAnswersRef.current[questionId] ?? {
            questionId,
            selected: null,
            flagged: false,
            timeSpent: 0,
          },
        }));
        setAnswerSaveStates((current) => ({
          ...current,
          [questionId]: "error",
        }));
        setSaveError("Could not save this answer. Please try again.");
      }
    });

    answerSaveQueuesRef.current.set(questionId, queuedSave);
    void queuedSave.finally(() => {
      if (answerSaveQueuesRef.current.get(questionId) === queuedSave) {
        answerSaveQueuesRef.current.delete(questionId);
      }
    });
  }

  function updateAnswer(updates: Partial<ExamAnswer>) {
    if (!question || submittedRef.current) return;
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
    setSaveError(null);
    persistAnswer(question.id, next);
  }

  function selectChoice(choiceId: string) {
    if (!question || submittedRef.current) return;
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
      if (!question || submittedRef.current) return;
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
    setIsSubmitting(true);
    setSaveError(null);
    try {
      await Promise.all(answerSaveQueuesRef.current.values());
      if (answerSaveFailuresRef.current.size > 0) {
        setSaveError(
          "Some answers could not be saved. Review them and try submitting again.",
        );
        submittedRef.current = false;
        return;
      }

      const result = await submitExamAction(sessionId);
      if (!result.ok) {
        setSaveError(result.error.message);
        submittedRef.current = false;
        return;
      }
      router.push(`/results/${sessionId}`);
    } catch {
      setSaveError("Could not submit the exam. Please try again.");
      submittedRef.current = false;
    } finally {
      setIsSubmitting(false);
    }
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

        <div
          className="mt-6 space-y-3"
          role="group"
          aria-label="Answer choices"
          aria-busy={answerSaveStates[question.id] === "saving"}
        >
          {question.choices.map((choice) => {
            const isStruck = struck[question.id]?.includes(choice.id);
            const isSelected = answer.selected?.includes(choice.id) ?? false;
            return (
              <div
                key={choice.id}
                className={`grid grid-cols-[32px_minmax(0,1fr)_32px] items-center rounded-[6px] border transition-colors ${
                  isSelected
                    ? "border-primary bg-primary/5"
                    : "border-border bg-card"
                } ${isStruck ? "bg-muted/40" : ""}`}
              >
                <button
                  type="button"
                  className="h-full px-3 py-4 text-left font-mono text-sm"
                  onClick={() => selectChoice(choice.id)}
                  disabled={isSubmitting}
                  aria-pressed={isSelected}
                  aria-label={`${question.answerMode === "multiple" ? "Toggle" : "Choose"} option ${choice.id}`}
                >
                  {choice.id}
                </button>
                <button
                  type="button"
                  className={`min-w-0 py-4 text-left ${
                    isStruck ? "text-muted-foreground line-through" : ""
                  }`}
                  onClick={() => selectChoice(choice.id)}
                  disabled={isSubmitting}
                >
                  {choice.text}
                </button>
                <button
                  type="button"
                  aria-label={`${isStruck ? "Restore" : "Eliminate"} option ${choice.id}`}
                  aria-pressed={isStruck}
                  title={isStruck ? "Restore option" : "Eliminate option"}
                  className={`flex h-full w-full items-center justify-center rounded-r-[5px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
                    isStruck
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                  disabled={isSubmitting}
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

        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          aria-busy={answerSaveStates[question.id] === "saving"}
          className="mt-3 min-h-5 text-xs text-muted-foreground"
        >
          {answerSaveStates[question.id] === "saving" ? (
            <span className="inline-flex items-center gap-2">
              <LoaderCircle
                aria-hidden="true"
                className="h-4 w-4 animate-spin"
              />
              Saving answer…
            </span>
          ) : answerSaveStates[question.id] === "saved" ? (
            "Answer saved."
          ) : null}
        </div>

        <div className="mt-6 flex items-center justify-between">
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            onClick={() => updateAnswer({ flagged: !answer.flagged })}
          >
            <Flag className="h-4 w-4" />
            {answer.flagged ? "Flagged" : "Flag"}
          </Button>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting || currentIndex === 0}
              onClick={() => setCurrentIndex((index) => index - 1)}
            >
              Previous
            </Button>
            {currentIndex < questions.length - 1 ? (
              <Button
                type="button"
                disabled={isSubmitting}
                onClick={() => setCurrentIndex((index) => index + 1)}
              >
                Next
              </Button>
            ) : (
              <Button
                type="button"
                onClick={submit}
                disabled={isSubmitting || hasPendingAnswerSaves}
                aria-busy={isSubmitting || hasPendingAnswerSaves}
              >
                {isSubmitting || hasPendingAnswerSaves ? (
                  <>
                    <LoaderCircle
                      aria-hidden="true"
                      className="h-4 w-4 animate-spin"
                    />
                    {isSubmitting ? "Submitting…" : "Saving answers…"}
                  </>
                ) : (
                  "Submit exam"
                )}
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
                disabled={isSubmitting}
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
