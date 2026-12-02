import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import type { DashboardData } from "../schemas/dashboard";

function getQuizHref(subjectId?: string, topicId?: string | null) {
  const params = new URLSearchParams();
  if (subjectId) params.set("subjectId", subjectId);
  if (topicId !== undefined) params.set("topicId", topicId ?? "");
  const query = params.toString();
  return query ? `/generate?${query}` : "/generate";
}

function Metric({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>{label}</CardDescription>
        <CardTitle className="font-mono text-3xl">{value}</CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        {detail}
      </CardContent>
    </Card>
  );
}

export function DashboardView({ data }: { data: DashboardData }) {
  const maxActivity = Math.max(1, ...data.activity.map((day) => day.count));

  return (
    <section className="space-y-8">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
            Your study overview
          </p>
          <h1 className="mt-2 font-heading text-3xl">Dashboard</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            See what you have practiced and which topics may need another pass.
          </p>
        </div>
        <Link
          href="/generate"
          className="inline-flex min-h-10 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          Start a quiz
        </Link>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Metric
          label="Completed quizzes"
          value={String(data.completedQuizCount)}
          detail="Recent completed sessions"
        />
        <Metric
          label="Questions scored"
          value={String(data.questionCount)}
          detail="Across your recent completed quizzes"
        />
        <Metric
          label="Overall accuracy"
          value={
            data.overallAccuracy === null ? "—" : `${data.overallAccuracy}%`
          }
          detail="Unanswered questions count as incorrect"
        />
        <Metric
          label="Practice days"
          value={String(data.activeDays)}
          detail="Days with a completed quiz in the last 14 days"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Practice activity</CardTitle>
            <CardDescription>
              Completed quizzes over the last 14 days. No streaks, just your
              recent study rhythm.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {data.completedQuizCount === 0 ? (
              <p className="rounded-md bg-muted p-4 text-sm text-muted-foreground">
                Your activity will show here after your first completed quiz.
              </p>
            ) : (
              <ol
                aria-label="Completed quizzes per day for the last 14 days"
                className="grid grid-cols-7 gap-x-2 gap-y-4 sm:grid-cols-14"
              >
                {data.activity.map((day) => (
                  <li
                    key={day.date}
                    className="flex min-w-0 flex-col items-center gap-2"
                    title={`${day.date}: ${day.count} completed ${
                      day.count === 1 ? "quiz" : "quizzes"
                    }`}
                  >
                    <span className="text-[11px] text-muted-foreground">
                      {day.weekday}
                    </span>
                    <div className="flex h-16 w-full items-end justify-center">
                      <span
                        aria-hidden="true"
                        className={`w-3 rounded-sm ${
                          day.count > 0 ? "bg-primary" : "bg-muted"
                        }`}
                        style={{
                          height: `${Math.max(
                            day.count > 0 ? 8 : 3,
                            (day.count / maxActivity) * 64,
                          )}px`,
                        }}
                      />
                    </div>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {day.date.slice(-2)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Topics to revisit</CardTitle>
            <CardDescription>
              Topics below 70% accuracy with at least three question attempts.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {data.weakTopics.length > 0 ? (
              <ul className="divide-y">
                {data.weakTopics.map((topic) => (
                  <li key={topic.id} className="py-3 first:pt-0 last:pb-0">
                    <Link
                      href={getQuizHref(topic.subjectId, topic.topicId)}
                      className="group block rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="font-medium group-hover:underline">
                        {topic.name}
                      </span>
                      <span className="mt-1 block text-sm text-muted-foreground">
                        {topic.subjectName} · {topic.accuracy}% accuracy ·{" "}
                        {topic.questionCount} questions
                      </span>
                      <span className="mt-2 block text-sm text-primary">
                        Build a focused quiz
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="space-y-3 rounded-md bg-muted p-4">
                <p className="text-sm text-muted-foreground">
                  {data.questionCount === 0
                    ? "Complete a quiz to get topic-level recommendations."
                    : "No recurring weak topics found in your recent results."}
                </p>
                <Link
                  href="/generate"
                  className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                >
                  {data.questionCount === 0
                    ? "Generate your first quiz"
                    : "Keep practicing"}
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Mastery by subject</CardTitle>
            <CardDescription>
              Accuracy across questions in your recent completed quizzes.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {data.subjects.length > 0 ? (
              <ul className="space-y-5">
                {data.subjects.map((subject) => (
                  <li key={subject.id}>
                    <div className="mb-2 flex items-baseline justify-between gap-4">
                      <span className="font-medium">{subject.name}</span>
                      <span className="font-mono text-sm">
                        {subject.accuracy}%
                        <span className="ml-2 text-xs text-muted-foreground">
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
                      className="h-2 overflow-hidden rounded-sm bg-muted"
                    >
                      <div
                        aria-hidden="true"
                        className="h-full bg-primary"
                        style={{ width: `${subject.accuracy}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-md bg-muted p-4 text-sm text-muted-foreground">
                Subject mastery will appear after you complete a quiz.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Due reviews</CardTitle>
            <CardDescription>
              Spaced review reminders for cards you have saved.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="rounded-md bg-muted p-4 text-sm text-muted-foreground">
              Spaced reviews will appear here when flashcard scheduling is
              available.
            </p>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
