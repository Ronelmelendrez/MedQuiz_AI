import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Award,
  BadgeCheck,
  CalendarDays,
  Clock,
  Layers,
  Sparkles,
  Target,
  TrendingDown,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/shared/ui/badge";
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

function getQuizHref(subjectId?: string, topicId?: string | null) {
  const params = new URLSearchParams();
  if (subjectId) params.set("subjectId", subjectId);
  if (topicId !== undefined) params.set("topicId", topicId ?? "");
  const query = params.toString();
  return query ? `/generate?${query}` : "/generate";
}

function SectionIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span
      aria-hidden="true"
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-primary"
    >
      <Icon className="h-4 w-4" />
    </span>
  );
}

function SectionHeading({
  icon,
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
    <CardHeader className="flex-row items-start gap-3 space-y-0">
      <SectionIcon icon={icon} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base">{title}</CardTitle>
          {trailing}
        </div>
        <CardDescription className="mt-1">{description}</CardDescription>
      </div>
    </CardHeader>
  );
}

function StatCard({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
}) {
  return (
    <Card className="transition-shadow duration-200 hover:shadow-md">
      <CardContent className="p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-primary"
          >
            <Icon className="h-4 w-4" />
          </span>
        </div>
        <p className="mt-3 font-mono text-3xl font-semibold tabular-nums tracking-tight">
          {value}
        </p>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          {detail}
        </p>
      </CardContent>
    </Card>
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
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed bg-muted px-6 py-10 text-center">
      <span
        aria-hidden="true"
        className="flex h-10 w-10 items-center justify-center rounded-full bg-card text-primary shadow-sm"
      >
        <Icon className="h-5 w-5" />
      </span>
      <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
        {message}
      </p>
      {actionHref && actionLabel ? (
        <Button asChild size="sm" variant="outline" className="mt-1">
          <Link href={actionHref}>{actionLabel}</Link>
        </Button>
      ) : null}
    </div>
  );
}

export function DashboardView({ data }: { data: DashboardData }) {
  const maxActivity = Math.max(1, ...data.activity.map((day) => day.count));

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
            Your study overview
          </p>
          <h1 className="font-heading text-3xl tracking-tight sm:text-4xl">
            Dashboard
          </h1>
          <p className="max-w-lg text-muted-foreground">
            See what you have practiced and which topics may need another pass.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" asChild>
            <Link href="/materials/new">Add material</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/subjects">Browse subjects</Link>
          </Button>
          <Button asChild>
            <Link href="/generate">
              Start a quiz
              <ArrowRight />
            </Link>
          </Button>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Completed quizzes"
          value={String(data.completedQuizCount)}
          detail="Recent completed sessions"
          icon={BadgeCheck}
        />
        <StatCard
          label="Questions scored"
          value={String(data.questionCount)}
          detail="Across your recent completed quizzes"
          icon={Layers}
        />
        <StatCard
          label="Overall accuracy"
          value={
            data.overallAccuracy === null ? "—" : `${data.overallAccuracy}%`
          }
          detail="Unanswered questions count as incorrect"
          icon={Target}
        />
        <StatCard
          label="Practice days"
          value={String(data.activeDays)}
          detail="Days with a completed quiz in the last 14 days"
          icon={CalendarDays}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <Card className="shadow-sm">
          <SectionHeading
            icon={Activity}
            title="Practice activity"
            description="Completed quizzes over the last 14 days — your recent study rhythm, no streaks to maintain."
          />
          <CardContent>
            {data.completedQuizCount === 0 ? (
              <EmptyState
                icon={Sparkles}
                message="Your activity will show here after your first completed quiz."
                actionHref="/materials/new"
                actionLabel="Add material"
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
                    <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                      {day.weekday}
                    </span>
                    <div className="flex h-20 w-full items-end justify-center border-b border-border">
                      <span
                        aria-hidden="true"
                        className={cn(
                          "w-2.5 rounded-t-md",
                          day.count > 0 ? "bg-primary" : "bg-muted",
                        )}
                        style={{
                          height: `${Math.max(
                            day.count > 0 ? 8 : 3,
                            (day.count / maxActivity) * 72,
                          )}px`,
                        }}
                      />
                    </div>
                    <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                      {day.date.slice(-2)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <SectionHeading
            icon={TrendingDown}
            title="Topics to revisit"
            description="Topics below 70% accuracy with at least three question attempts."
            trailing={
              data.weakTopics.length > 0 ? (
                <Badge
                  variant="secondary"
                  className="shrink-0 font-mono tabular-nums"
                >
                  {data.weakTopics.length}
                </Badge>
              ) : null
            }
          />
          <CardContent>
            {data.weakTopics.length > 0 ? (
              <ul className="-mx-2 divide-y">
                {data.weakTopics.map((topic) => (
                  <li key={topic.id}>
                    <Link
                      href={getQuizHref(topic.subjectId, topic.topicId)}
                      className="group flex items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold group-hover:text-primary">
                          {topic.name}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {topic.subjectName} · {topic.questionCount} questions
                        </p>
                      </div>
                      <Badge
                        variant="secondary"
                        className="shrink-0 font-mono tabular-nums"
                      >
                        {topic.accuracy}%
                      </Badge>
                      <ArrowRight
                        aria-hidden="true"
                        className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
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
        <Card className="shadow-sm">
          <SectionHeading
            icon={Award}
            title="Mastery by subject"
            description="Accuracy across questions in your recent completed quizzes."
          />
          <CardContent>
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
                              "h-2 w-2 shrink-0 rounded-full",
                              onTrack ? "bg-correct" : "bg-flag",
                            )}
                          />
                          {subject.name}
                        </span>
                        <span className="flex items-baseline gap-2 font-mono text-sm tabular-nums">
                          {subject.accuracy}%
                          <span className="font-sans text-xs text-muted-foreground">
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
                        className="h-2 overflow-hidden rounded-full bg-muted"
                      >
                        <div
                          aria-hidden="true"
                          className={cn(
                            "h-full rounded-full",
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

        <Card className="shadow-sm">
          <SectionHeading
            icon={Clock}
            title="Due reviews"
            description="Spaced review reminders for cards you have saved."
          />
          <CardContent>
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
