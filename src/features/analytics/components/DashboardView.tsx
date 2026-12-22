import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Award,
  Clock,
  Sparkles,
  Target,
  TrendingDown,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/shared/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import { cn } from "@/shared/lib/utils";
import type { DashboardData } from "../schemas/dashboard";
import styles from "./dashboard.module.css";

function getQuizHref(subjectId?: string, topicId?: string | null) {
  const params = new URLSearchParams();
  if (subjectId) params.set("subjectId", subjectId);
  if (topicId !== undefined) params.set("topicId", topicId ?? "");
  const query = params.toString();
  return query ? `/generate?${query}` : "/generate";
}

function SectionHeading({
  title,
  description,
  trailing,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  trailing?: React.ReactNode;
}) {
  return (
    <CardHeader className={`${styles.sheetHeader} space-y-1`}>
      <div className="flex items-center justify-between gap-2">
        <CardTitle className={styles.rubricTitle}>{title}</CardTitle>
        {trailing}
      </div>
      <CardDescription className="text-[var(--ink-soft)]">
        {description}
      </CardDescription>
    </CardHeader>
  );
}

function StatCell({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="min-w-0 px-5 py-5">
      <p className={`${styles.rubricLabel} text-[var(--ink-soft)]`}>{label}</p>
      <p className={`${styles.statValue} mt-2`}>{value}</p>
      <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-soft)]">
        {detail}
      </p>
    </div>
  );
}

function EmptyState({
  icon: Icon,
  message,
  actionHref,
  actionLabel,
}: {
  icon: LucideIcon;
  message: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <div className="flex flex-col items-start gap-3 border border-dashed border-[var(--rule)] bg-[var(--paper-deep)] px-5 py-8 text-left">
      <Icon
        aria-hidden="true"
        className="h-5 w-5 text-[var(--signal-ink)]"
      />
      <p className="max-w-xs text-sm leading-relaxed text-[var(--ink-soft)]">
        {message}
      </p>
      {actionHref && actionLabel ? (
        <Button
          asChild
          size="sm"
          variant="outline"
          className="mt-1 rounded-none border-[var(--ink)] bg-transparent font-[family-name:var(--font-rubric)] font-bold tracking-[0.08em] uppercase shadow-none hover:bg-[var(--paper)]"
        >
          <Link href={actionHref}>{actionLabel}</Link>
        </Button>
      ) : null}
    </div>
  );
}

const ctaButtonClass =
  "rounded-none bg-[var(--cta,#c2410c)] font-[family-name:var(--font-rubric)] font-bold tracking-[0.08em] text-[var(--cta-foreground,#fff7ed)] uppercase shadow-none hover:bg-[var(--cta-hover,#9a3412)]";
const outlineButtonClass =
  "rounded-none border-[var(--ink)] bg-transparent font-[family-name:var(--font-rubric)] font-bold tracking-[0.08em] uppercase shadow-none hover:bg-[var(--paper-deep)]";

export function DashboardView({ data }: { data: DashboardData }) {
  const maxActivity = Math.max(1, ...data.activity.map((day) => day.count));

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <h1
            className="text-4xl font-semibold tracking-[0.01em] uppercase"
            style={{ fontFamily: "var(--font-rubric), sans-serif" }}
          >
            Dashboard
          </h1>
          <p className="max-w-lg text-[var(--ink-soft)]">
            See what you have practiced and which topics may need another pass.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" asChild className={outlineButtonClass}>
            <Link href="/subjects">Browse subjects</Link>
          </Button>
          <Button asChild className={ctaButtonClass}>
            <Link href="/generate">
              Start a quiz
              <ArrowRight />
            </Link>
          </Button>
        </div>
      </header>

      <Card className={styles.sheet}>
        <CardContent className="grid grid-cols-2 divide-[var(--rule)] px-0 py-0 lg:grid-cols-4 lg:divide-x">
          <StatCell
            label="Completed quizzes"
            value={String(data.completedQuizCount)}
            detail="Recent completed sessions"
          />
          <StatCell
            label="Questions scored"
            value={String(data.questionCount)}
            detail="Across your recent completed quizzes"
          />
          <StatCell
            label="Overall accuracy"
            value={
              data.overallAccuracy === null ? "—" : `${data.overallAccuracy}%`
            }
            detail="Unanswered questions count as incorrect"
          />
          <StatCell
            label="Practice days"
            value={String(data.activeDays)}
            detail="Days with a completed quiz in the last 14 days"
          />
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <Card className={styles.sheet}>
          <SectionHeading
            icon={Activity}
            title="Practice activity"
            description="Completed quizzes over the last 14 days — your recent study rhythm, no streaks to maintain."
          />
          <CardContent className={styles.sheetBody}>
            {data.completedQuizCount === 0 ? (
              <EmptyState
                icon={Sparkles}
                message="Your activity will show here after your first completed quiz."
                actionHref="/generate"
                actionLabel="Generate your first quiz"
              />
            ) : (
              <ol
                aria-label="Completed quizzes per day for the last 14 days"
                className="grid grid-cols-7 gap-x-2 gap-y-4 sm:grid-cols-14"
              >
                {data.activity.map((day) => (
                  <li
                    key={day.date}
                    className="flex min-w-0 flex-col items-center gap-1.5"
                    title={`${day.date}: ${day.count} completed ${
                      day.count === 1 ? "quiz" : "quizzes"
                    }`}
                  >
                    <span className="text-[10px] font-semibold tracking-[0.1em] text-[var(--ink-soft)] uppercase">
                      {day.weekday}
                    </span>
                    <div className="flex h-20 w-full items-end justify-center border-b border-[var(--rule)]">
                      <span
                        aria-hidden="true"
                        className={cn(
                          "w-2.5",
                          day.count > 0
                            ? "bg-[var(--signal)]"
                            : "bg-[var(--paper-deep)]",
                        )}
                        style={{
                          height: `${Math.max(
                            day.count > 0 ? 8 : 3,
                            (day.count / maxActivity) * 72,
                          )}px`,
                        }}
                      />
                    </div>
                    <span className="text-[10px] text-[var(--ink-soft)] tabular-nums">
                      {day.date.slice(-2)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>

        <Card className={styles.sheet}>
          <SectionHeading
            icon={TrendingDown}
            title="Topics to revisit"
            description="Topics below 70% accuracy with at least three question attempts."
            trailing={
              data.weakTopics.length > 0 ? (
                <span className={`${styles.tag} shrink-0`}>
                  {data.weakTopics.length}
                </span>
              ) : null
            }
          />
          <CardContent className={styles.sheetBody}>
            {data.weakTopics.length > 0 ? (
              <ul className="-mx-2 divide-y divide-[var(--rule)]">
                {data.weakTopics.map((topic) => (
                  <li key={topic.id}>
                    <Link
                      href={getQuizHref(topic.subjectId, topic.topicId)}
                      className="group flex items-center gap-3 rounded-none px-2 py-3 transition-colors hover:bg-[var(--paper-deep)] focus-visible:outline-2 focus-visible:outline-[var(--signal)]"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold group-hover:text-[var(--signal-ink)]">
                          {topic.name}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-[var(--ink-soft)]">
                          {topic.subjectName} · {topic.questionCount} questions
                        </p>
                      </div>
                      <span className={`${styles.tag} shrink-0`}>
                        {topic.accuracy}%
                      </span>
                      <ArrowRight
                        aria-hidden="true"
                        className="h-4 w-4 shrink-0 text-[var(--ink-soft)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--signal-ink)]"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={data.questionCount === 0 ? Sparkles : Target}
                message={
                  data.questionCount === 0
                    ? "Complete a quiz to get topic-level recommendations."
                    : "No recurring weak topics found in your recent results."
                }
                actionHref="/generate"
                actionLabel={
                  data.questionCount === 0
                    ? "Generate your first quiz"
                    : "Keep practicing"
                }
              />
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Card className={styles.sheet}>
          <SectionHeading
            icon={Award}
            title="Mastery by subject"
            description="Accuracy across questions in your recent completed quizzes."
          />
          <CardContent className={styles.sheetBody}>
            {data.subjects.length > 0 ? (
              <ul className="space-y-5">
                {data.subjects.map((subject) => {
                  const onTrack = subject.accuracy >= 70;
                  return (
                    <li key={subject.id} className="space-y-2">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="flex items-center gap-2 text-sm font-medium">
                          <span
                            aria-hidden="true"
                            className={cn(
                              "h-2 w-2 shrink-0",
                              onTrack ? "bg-correct" : "bg-flag",
                            )}
                          />
                          {subject.name}
                        </span>
                        <span className="flex items-baseline gap-2 text-sm tabular-nums">
                          {subject.accuracy}%
                          <span className="text-xs text-[var(--ink-soft)]">
                            {subject.questionCount} Q
                          </span>
                        </span>
                      </div>
                      <div
                        role="meter"
                        aria-label={`${subject.name} accuracy`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={subject.accuracy}
                        aria-valuetext={`${subject.accuracy}% accuracy`}
                        className="h-2 overflow-hidden rounded-none bg-[var(--paper-deep)]"
                      >
                        <div
                          aria-hidden="true"
                          className={cn(
                            "h-full rounded-none",
                            onTrack ? "bg-correct" : "bg-flag",
                          )}
                          style={{ width: `${subject.accuracy}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState
                icon={Award}
                message="Subject mastery will appear after you complete a quiz."
                actionHref="/generate"
                actionLabel="Start a quiz"
              />
            )}
          </CardContent>
        </Card>

        <Card className={styles.sheet}>
          <SectionHeading
            icon={Clock}
            title="Due reviews"
            description="Spaced review reminders for cards you have saved."
          />
          <CardContent className={styles.sheetBody}>
            <EmptyState
              icon={Clock}
              message="Spaced reviews will appear here when flashcard scheduling is available."
            />
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
