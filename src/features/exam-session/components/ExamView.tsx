"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Flag, Strikethrough } from "lucide-react";
import { Button } from "@/shared/ui/button";
import type { StoredQuestion } from "@/features/quiz-generation";
import type { ExamAnswer } from "../schemas/exam";
import { autosaveAnswerAction, submitExamAction } from "../actions/examActions";

type ExamViewProps = {
  sessionId: string;
  questions: StoredQuestion[];
  initialAnswers: ExamAnswer[];
  timeLimit: number | null;
};

export function ExamView({
  sessionId,
  questions,
  initialAnswers,
  timeLimit,
}: ExamViewProps) {
  const router = useRouter();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, ExamAnswer>>(
    Object.fromEntries(
      initialAnswers.map((answer) => [answer.questionId, answer]),
    ),
  );
  const [struck, setStruck] = useState<Record<string, string[]>>({});
  const [remainingSeconds, setRemainingSeconds] = useState(timeLimit);
  const [saveError, setSaveError] = useState<string | null>(null);
  const timeRef = useRef(0);
  const submittedRef = useRef(false);

  const question = questions[currentIndex];

  const answeredCount = useMemo(
    () =>
      Object.values(answers).filter((answer) => answer.selected !== null)
        .length,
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

  useEffect(() => {
    const ticker = window.setInterval(() => {
      timeRef.current += 1;
      if (timeLimit !== null) {
        setRemainingSeconds((current) =>
          current === null ? null : Math.max(0, current - 1),
        );
      }
    }, 1000);
    return () => window.clearInterval(ticker);
  }, [timeLimit]);

  useEffect(() => {
    function handleKeyboard(event: KeyboardEvent) {
      if (!question) return;
      const key = event.key.toUpperCase();
      if (["A", "B", "C", "D", "E"].includes(key)) {
        const choice = question.choices.find((option) => option.id === key);
        if (choice) updateAnswer({ selected: choice.id });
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
      : `${Math.floor(remainingSeconds / 60)
          .toString()
          .padStart(2, "0")}:${(remainingSeconds % 60)
          .toString()
          .padStart(2, "0")}`;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,720px)_220px] lg:justify-center">
      <section>
        <div className="mb-5 flex items-center justify-between border-b pb-4">
          <p className="font-mono text-xs uppercase text-muted-foreground">
            Question {currentIndex + 1} of {questions.length}
          </p>
          <p className="font-mono text-sm" aria-live="polite">
            {timer}
          </p>
        </div>

        <h1 className="max-w-[68ch] font-heading text-xl leading-[30px] sm:text-[22px]">
          {question.stem}
        </h1>

        <div className="mt-6 space-y-3">
          {question.choices.map((choice) => {
            const isStruck = struck[question.id]?.includes(choice.id);
            return (
              <div
                key={choice.id}
                className={`grid grid-cols-[32px_minmax(0,1fr)_32px] items-center rounded-[6px] border transition-colors ${
                  answer.selected === choice.id
                    ? "border-primary bg-primary/5"
                    : "border-border bg-card"
                } ${isStruck ? "opacity-50" : ""}`}
              >
                <button
                  type="button"
                  className="h-full px-3 py-4 text-left font-mono text-sm"
                  onClick={() => updateAnswer({ selected: choice.id })}
                  aria-label={`Choose option ${choice.id}`}
                >
                  {choice.id}
                </button>
                <button
                  type="button"
                  className={`py-4 text-left ${isStruck ? "line-through" : ""}`}
                  onClick={() => updateAnswer({ selected: choice.id })}
                >
                  {choice.text}
                </button>
                <button
                  type="button"
                  aria-label={`Strike out option ${choice.id}`}
                  className="h-full"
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
                  <Strikethrough className="mx-auto h-4 w-4" />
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
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setCurrentIndex(index)}
                className={`h-9 rounded-md border text-sm ${
                  index === currentIndex
                    ? "border-primary bg-primary text-primary-foreground"
                    : itemAnswer.selected
                      ? "bg-secondary"
                      : ""
                }`}
                aria-label={`Go to question ${index + 1}`}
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
