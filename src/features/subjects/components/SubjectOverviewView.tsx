import Link from "next/link";
import { ArrowRight, Target } from "lucide-react";
import type {
  SubjectQuiz,
  SubjectWorkspaceSummary,
  WorkspaceTopic,
} from "../queries/getSubjectWorkspace";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";
import shellStyles from "@/shared/ui/app-shell.module.css";

function formatScore(score: number | null) {
  return score === null ? "—" : `${Math.round(score)}%`;
}

function formatDate(value: string | null) {
  if (!value) return "No attempts yet";
  return new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(
    new Date(value),
  );
}

function StatCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-5">
      <p className={`${shellStyles.rubricLabel} text-[var(--ink-soft)]`}>
        {label}
      </p>
      <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight">
        {value}
      </p>
    </div>
  );
}

export function SubjectOverviewView({
  subject,
  topics,
  quizzes,
}: {
  subject: SubjectWorkspaceSummary;
  topics: WorkspaceTopic[];
  quizzes: SubjectQuiz[];
}) {
  const recentAttempts = quizzes
    .filter((quiz) => quiz.lastAttemptAt)
    .slice(0, 5);

  return (
    <section className="space-y-6">
      <p className="max-w-3xl text-[var(--ink-soft)]">
        {subject.needsReviewCount > 0
          ? `${subject.needsReviewCount} ${
              subject.needsReviewCount === 1
                ? "question needs"
                : "questions need"
            } review based on your latest submitted answers.`
          : "You’re all caught up. Review topics and quiz activity for this subject here."}
      </p>

      <Card className={shellStyles.sheet}>
        <CardContent className="grid divide-y divide-[var(--rule)] p-0 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          <StatCell label="Quizzes" value={String(subject.quizCount)} />
          <StatCell
            label="Submitted attempts"
            value={String(subject.submittedAttemptCount)}
          />
          <StatCell
            label="Average score"
            value={formatScore(subject.averageScore)}
          />
          <StatCell
            label="Needs review"
            value={String(subject.needsReviewCount)}
          />
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]">
        <Card className={`${shellStyles.sheet} overflow-hidden`}>
          <CardHeader
            className={`${shellStyles.sheetHeader} flex-row items-center justify-between gap-3 space-y-0`}
          >
            <CardTitle className={shellStyles.rubricTitle}>Topics</CardTitle>
            <Link
              href={`/subjects/${subject.slug}/topics`}
              className="inline-flex items-center gap-1 rounded-none text-sm font-semibold text-[var(--signal-ink)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--signal)]"
            >
              All topics <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </CardHeader>
          {topics.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[34rem] text-left text-sm">
                <thead className="border-b border-[var(--rule)]">
                  <tr
                    className={`${shellStyles.rubricLabel} text-[var(--ink-soft)]`}
                  >
                    <th scope="col" className="px-5 py-3 font-semibold">
                      Topic
                    </th>
                    <th scope="col" className="px-5 py-3 font-semibold">
                      Materials
                    </th>
                    <th scope="col" className="px-5 py-3 font-semibold">
                      Quizzes
                    </th>
                    <th scope="col" className="px-5 py-3 font-semibold">
                      Latest score
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--rule)]">
                  {topics.slice(0, 6).map((topic) => (
                    <tr key={topic.id}>
                      <th scope="row" className="px-5 py-3 font-medium">
                        <Link
                          href={`/subjects/${subject.slug}/topics/${topic.id}`}
                          className="rounded-none hover:text-[var(--signal-ink)] focus-visible:outline-2 focus-visible:outline-[var(--signal)]"
                        >
                          {topic.name}
                        </Link>
                      </th>
                      <td className="px-5 py-3 tabular-nums">
                        {topic.readyCount}/{topic.materialCount} ready
                      </td>
                      <td className="px-5 py-3 tabular-nums">
                        {topic.quizCount}
                      </td>
                      <td className="px-5 py-3 tabular-nums">
                        {formatScore(topic.latestScore)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <CardContent className="space-y-3 pt-5">
              <p className="text-sm text-[var(--ink-soft)]">
                No topics yet. Add a topic to organize materials and quizzes.
              </p>
              <Button
                asChild
                size="sm"
                variant="outline"
                className="rounded-none border-[var(--ink)] bg-transparent font-[family-name:var(--font-rubric)] font-bold tracking-[0.08em] uppercase shadow-none hover:bg-[var(--paper-deep)]"
              >
                <Link href={`/subjects/${subject.slug}/topics`}>
                  Open topics
                </Link>
              </Button>
            </CardContent>
          )}
        </Card>

        <Card className={shellStyles.sheet}>
          <CardHeader className={shellStyles.sheetHeader}>
            <CardTitle className={shellStyles.rubricTitle}>
              Recent quiz activity
            </CardTitle>
          </CardHeader>
          {recentAttempts.length > 0 ? (
            <ul className="divide-y divide-[var(--rule)]">
              {recentAttempts.map((quiz) => (
                <li
                  key={quiz.id}
                  className="flex items-start justify-between gap-3 px-5 py-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {quiz.name?.trim() ||
                        `${quiz.questionCount}-question quiz`}
                    </p>
                    <p className="mt-1 text-xs text-[var(--ink-soft)]">
                      {quiz.topicDeleted
                        ? "Topic deleted"
                        : (quiz.topicName ?? "All topics")}{" "}
                      · {formatDate(quiz.lastAttemptAt)}
                    </p>
                  </div>
                  <span className={`${shellStyles.tag} shrink-0`}>
                    {formatScore(quiz.latestScore)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <CardContent className="pt-5 text-sm text-[var(--ink-soft)]">
              No quiz attempts yet. Generate your first quiz from a topic.
            </CardContent>
          )}
          {subject.needsReviewCount > 0 && (
            <div className="border-t border-[var(--rule)] px-5 py-4">
              <Link
                href={`/subjects/${subject.slug}/review`}
                className="inline-flex items-center gap-2 rounded-none text-sm font-semibold text-[var(--signal-ink)] focus-visible:outline-2 focus-visible:outline-[var(--signal)]"
              >
                <Target className="h-4 w-4" aria-hidden />
                Review {subject.needsReviewCount} questions
              </Link>
            </div>
          )}
        </Card>
      </div>
    </section>
  );
}
