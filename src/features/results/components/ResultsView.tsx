import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  CircleAlert,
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

function AnswerChoiceCard({
  choice,
  correct,
}: {
  choice: { id: string; text: string };
  correct: boolean;
}) {
  return (
    <div
      className={`flex min-w-0 items-start gap-3 rounded-lg border px-3 py-2.5 ${
        correct
          ? "border-correct/30 bg-correct/5"
          : "border-destructive/30 bg-destructive/5"
      }`}
    >
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold ${
          correct
            ? "bg-correct/10 text-correct"
            : "bg-destructive/10 text-destructive"
        }`}
      >
        {choice.id}
      </span>
      <span className="min-w-0 pt-0.5 text-sm leading-5">{choice.text}</span>
    </div>
  );
}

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
        <Card className="overflow-hidden border-primary/20 shadow-sm">
          <CardContent className="flex h-full flex-col justify-between gap-6 p-5 sm:flex-row sm:items-center sm:p-8">
            <div className="min-w-0 space-y-4">
              <Badge variant="secondary" className="gap-1.5">
                <Target className="h-3.5 w-3.5" />
                Performance
              </Badge>
              <div>
                <h2 className="font-heading text-xl leading-snug sm:text-2xl">
                  {missedCount === 0
                    ? "Excellent work!"
                    : `${missedCount} ${
                        missedCount === 1 ? "question to" : "questions to"
                      } revisit`}
                </h2>
                <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                  {missedCount === 0
                    ? "Every question was answered correctly. Keep building on this momentum."
                    : "Review the answers and topic breakdown below to focus your next study session."}
                </p>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <CheckCircle2 className="h-4 w-4 text-correct" />
                  <span className="font-medium text-foreground">
                    {correct}
                  </span>{" "}
                  correct
                </span>
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <CircleAlert className="h-4 w-4 text-destructive" />
                  <span className="font-medium text-foreground">
                    {missedCount}
                  </span>{" "}
                  to review
                </span>
              </div>
            </div>
            <div className="flex shrink-0 items-center justify-center gap-4 rounded-2xl border bg-muted/30 px-5 py-4 sm:flex-col sm:gap-2 sm:px-7 sm:py-5">
              <div
                role="meter"
                aria-label="Quiz score"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={score}
                aria-valuetext={`${score}%`}
                className="relative h-24 w-24"
              >
                <svg
                  viewBox="0 0 100 100"
                  aria-hidden="true"
                  className="h-full w-full -rotate-90"
                >
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    fill="none"
                    className="stroke-muted"
                    strokeWidth="8"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    fill="none"
                    className="stroke-primary"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray="263.89"
                    strokeDashoffset={263.89 * (1 - score / 100)}
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center font-mono text-2xl font-semibold tabular-nums">
                  {score}
                  <span className="text-base text-muted-foreground">%</span>
                </span>
              </div>
              <p className="text-center text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Session score
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Session summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between gap-3 rounded-xl border bg-card p-3">
              <span className="flex min-w-0 items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-correct/10 text-correct">
                  <CheckCircle2 className="h-4 w-4" />
                </span>
                <span className="text-sm font-medium">Correct</span>
              </span>
              <span className="font-mono text-xl font-semibold tabular-nums">
                {correct}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl border bg-card p-3">
              <span className="flex min-w-0 items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
                  <CircleAlert className="h-4 w-4" />
                </span>
                <span className="text-sm font-medium">Missed</span>
              </span>
              <span className="font-mono text-xl font-semibold tabular-nums">
                {missedCount}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl border bg-card p-3">
              <span className="flex min-w-0 items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Target className="h-4 w-4" />
                </span>
                <span className="text-sm font-medium">Topics</span>
              </span>
              <span className="font-mono text-xl font-semibold tabular-nums">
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
            <ol className="divide-y">
              {missed.map((item) => {
                const selectedChoices = item.choices.filter((choice) =>
                  item.selected?.includes(choice.id),
                );
                const correctChoices = item.choices.filter((choice) =>
                  item.correct.includes(choice.id),
                );
                return (
                  <li
                    key={item.questionId}
                    className="grid gap-3 py-4 first:pt-0 last:pb-0 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-start"
                  >
                    <span className="font-mono text-xs text-muted-foreground">
                      {String(item.questionNumber).padStart(2, "0")}
                    </span>
                    <div className="min-w-0">
                      {item.topic && (
                        <p className="mb-1 text-xs font-medium text-primary">
                          {item.topic}
                        </p>
                      )}
                      <p className="line-clamp-2 text-sm font-medium leading-relaxed">
                        {item.stem}
                      </p>
                      <div className="mt-4 grid gap-3 md:grid-cols-2">
                        <div className="min-w-0 space-y-2">
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Your answer
                          </p>
                          {selectedChoices.length > 0 ? (
                            <div className="space-y-2">
                              {selectedChoices.map((choice) => (
                                <AnswerChoiceCard
                                  key={choice.id}
                                  choice={choice}
                                  correct={item.correct.includes(choice.id)}
                                />
                              ))}
                            </div>
                          ) : (
                            <p className="rounded-lg border border-dashed bg-muted/30 px-3 py-2.5 text-sm text-muted-foreground">
                              Not answered
                            </p>
                          )}
                        </div>
                        <div className="min-w-0 space-y-2">
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Correct answer
                          </p>
                          <div className="space-y-2">
                            {correctChoices.map((choice) => (
                              <AnswerChoiceCard
                                key={choice.id}
                                choice={choice}
                                correct
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                    <Badge
                      variant="secondary"
                      className="w-fit text-destructive"
                    >
                      Review
                    </Badge>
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
