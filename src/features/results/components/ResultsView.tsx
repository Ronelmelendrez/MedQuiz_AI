import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  CircleX,
  Target,
  TrendingDown,
} from "lucide-react";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";
import type { ReviewItem } from "../repositories/resultsRepository";
import { PageHeader } from "@/shared/ui/page-header";

type ResultsViewProps = {
  sessionId: string;
  attemptLabel: string;
  score: number;
  correct: number;
  total: number;
  missed: ReviewItem[];
  sourceDeletedCount: number;
  sourceDeletedMissedCount: number;
  topicBreakdown: Array<{
    topic: string;
    correct: number;
    total: number;
    missed: number;
    score: number;
  }>;
};

export function ResultsView({
  sessionId,
  attemptLabel,
  score,
  correct,
  total,
  missed,
  sourceDeletedCount,
  sourceDeletedMissedCount,
  topicBreakdown,
}: ResultsViewProps) {
  const weakestTopics = topicBreakdown.slice(0, 3);
  const leadTopic = weakestTopics[0];
  const reviewHref = `/review/${sessionId}`;
  const missedCount = missed.length + sourceDeletedMissedCount;

  return (
    <section className="space-y-6">
      <PageHeader
        breadcrumb={[
          { label: "History", href: "/history" },
          { label: attemptLabel, href: `/results/${sessionId}` },
          { label: "Results" },
        ]}
        title={
          leadTopic
            ? `Focus next on ${leadTopic.topic}`
            : "Your session is complete"
        }
        actions={
          <Button asChild variant="outline" className="shrink-0">
            <Link href="/dashboard">
              Back to dashboard
              <ArrowRight />
            </Link>
          </Button>
        }
      />
      <p className="text-muted-foreground">
        You answered{" "}
        <strong className="text-foreground">
          {correct} of {total}
        </strong>{" "}
        questions correctly.
      </p>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(260px,0.7fr)]">
        <Card className="border-primary/20 shadow-sm">
          <CardContent className="flex h-full flex-col justify-between gap-6 p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="space-y-3">
              <Badge variant="secondary" className="gap-1.5">
                <Target className="h-3.5 w-3.5" />
                Performance
              </Badge>
              <p className="max-w-xl text-lg leading-relaxed">
                {missedCount === 0
                  ? "Excellent work — every question was answered correctly."
                  : `${missedCount} ${
                      missedCount === 1 ? "question needs" : "questions need"
                    } another look. Review available items and topics below.`}
              </p>
            </div>
            <div className="shrink-0 rounded-xl bg-primary/5 px-6 py-5 text-center">
              <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
                Score
              </p>
              <p className="mt-1 font-mono text-5xl font-semibold tabular-nums tracking-tight">
                {score}
                <span className="text-2xl text-muted-foreground">%</span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {correct} correct · {missedCount} missed
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Session summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 p-3">
              <span className="flex items-center gap-2 text-sm text-muted-foreground">
                <CheckCircle2 className="h-4 w-4 text-correct" />
                Correct
              </span>
              <span className="font-mono text-lg font-semibold tabular-nums">
                {correct}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 p-3">
              <span className="flex items-center gap-2 text-sm text-muted-foreground">
                <CircleAlert className="h-4 w-4 text-destructive" />
                Missed
              </span>
              <span className="font-mono text-lg font-semibold tabular-nums">
                {missedCount}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 p-3">
              <span className="flex items-center gap-2 text-sm text-muted-foreground">
                <Target className="h-4 w-4 text-primary" />
                Topics
              </span>
              <span className="font-mono text-lg font-semibold tabular-nums">
                {topicBreakdown.length}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="shadow-sm">
        <CardHeader className="flex-row items-start justify-between gap-3">
          <div>
            <CardTitle className="text-base">Topic accuracy</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              The weakest topics are listed first to help prioritize review.
            </p>
          </div>
          <TrendingDown
            aria-hidden="true"
            className="mt-1 h-5 w-5 shrink-0 text-primary"
          />
        </CardHeader>
        <CardContent>
          {topicBreakdown.some((topic) => topic.topic === "Uncategorized") && (
            <p className="mb-4 rounded-lg border border-dashed bg-muted/30 p-3 text-sm text-muted-foreground">
              Questions without a stored topic label are grouped under
              Uncategorized.
            </p>
          )}
          {weakestTopics.length > 0 ? (
            <ol className="space-y-4">
              {topicBreakdown.map((topic, index) => (
                <li
                  key={topic.topic}
                  className="rounded-lg border bg-background p-4"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <div className="min-w-0">
                        <span className="truncate text-sm font-medium">
                          {topic.topic}
                        </span>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {topic.correct} of {topic.total} correct ·{" "}
                          {topic.missed} to review
                        </p>
                      </div>
                      {index < 3 && (
                        <Badge variant="secondary" className="shrink-0">
                          Needs focus
                        </Badge>
                      )}
                    </div>
                    <span className="font-mono text-sm font-semibold tabular-nums">
                      {topic.score}%
                    </span>
                  </div>
                  <div
                    className="h-2 overflow-hidden rounded-full bg-muted"
                    role="progressbar"
                    aria-label={`${topic.topic} accuracy`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={topic.score}
                  >
                    <div
                      className="h-full rounded-full bg-primary transition-[width]"
                      style={{ width: `${topic.score}%` }}
                    />
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="rounded-lg border border-dashed bg-muted/30 p-5 text-sm text-muted-foreground">
              Topic-level results will appear when this quiz has categorized
              questions.
            </p>
          )}
        </CardContent>
      </Card>

      <Card className="shadow-sm">
        <CardHeader className="flex-row items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base">Missed questions</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              Revisit the correct answer and the reasoning behind it.
            </p>
          </div>
          <Badge variant="secondary" className="font-mono tabular-nums">
            {missed.length}
          </Badge>
        </CardHeader>
        <CardContent>
          {sourceDeletedCount > 0 && (
            <p className="mb-4 rounded-lg border border-dashed bg-muted/40 p-3 text-sm text-muted-foreground">
              {sourceDeletedCount} question
              {sourceDeletedCount === 1 ? " was" : "s were"} removed with a
              source file. Their effect on this score is preserved;{" "}
              {sourceDeletedMissedCount} missed item
              {sourceDeletedMissedCount === 1 ? " is" : "s are"} not available
              to review.
            </p>
          )}
          {missed.length > 0 ? (
            <ol className="space-y-4">
              {missed.map((item) => {
                const selectedChoices = item.choices
                  .filter((choice) => item.selected?.includes(choice.id))
                  .map((choice) => `${choice.id} — ${choice.text}`);
                const correctChoices = item.choices
                  .filter((choice) => item.correct.includes(choice.id))
                  .map((choice) => `${choice.id} — ${choice.text}`);
                return (
                  <li
                    key={item.questionId}
                    className="rounded-xl border bg-background p-4 sm:p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-mono text-xs font-semibold tabular-nums text-muted-foreground">
                          Question {String(item.questionNumber).padStart(2, "0")}
                        </span>
                        {item.topic && (
                          <span className="text-sm font-medium text-primary">
                            {item.topic}
                          </span>
                        )}
                      </div>
                      <Badge variant="destructive" className="shrink-0">
                        Review
                      </Badge>
                    </div>
                    <p className="mt-3 text-base font-medium leading-relaxed">
                      {item.stem}
                    </p>
                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      <div className="rounded-lg border border-[hsl(var(--incorrect))] bg-[hsl(var(--incorrect)/0.07)] p-3.5">
                        <p className="flex items-center gap-2 text-sm font-semibold text-[hsl(var(--incorrect))]">
                          <CircleX aria-hidden="true" className="h-4 w-4" />
                          Your answer
                        </p>
                        <p className="mt-1.5 text-sm leading-relaxed text-foreground">
                          {selectedChoices.length > 0
                            ? selectedChoices.join("; ")
                            : "Not answered"}
                        </p>
                      </div>
                      <div className="rounded-lg border border-[hsl(var(--correct))] bg-[hsl(var(--correct)/0.07)] p-3.5">
                        <p className="flex items-center gap-2 text-sm font-semibold text-[hsl(var(--correct))]">
                          <CheckCircle2
                            aria-hidden="true"
                            className="h-4 w-4"
                          />
                          Correct answer
                        </p>
                        <p className="mt-1.5 text-sm leading-relaxed text-foreground">
                          {correctChoices.join("; ")}
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="rounded-lg border border-dashed bg-muted/30 p-5 text-sm text-muted-foreground">
              No missed items in this session. You can still review every
              explanation and source citation.
            </p>
          )}
          <div className="mt-5 flex flex-col gap-2 border-t pt-4 sm:flex-row">
            <Button asChild>
              <Link href={reviewHref}>
                Review all answers
                <ArrowRight />
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/dashboard">Return to dashboard</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
      <p className="font-mono text-xs text-muted-foreground">
        Session {sessionId}
      </p>
    </section>
  );
}
