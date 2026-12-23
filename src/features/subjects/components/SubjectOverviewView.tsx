import Link from "next/link";
import { ArrowRight, BookOpen, ClipboardList, Target } from "lucide-react";
import type {
  SubjectQuiz,
  SubjectWorkspaceSummary,
  WorkspaceTopic,
} from "../queries/getSubjectWorkspace";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";

function formatScore(score: number | null) {
  return score === null ? "—" : `${Math.round(score)}%`;
}

function formatDate(value: string | null) {
  if (!value) return "No attempts yet";
  return new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(
    new Date(value),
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
      <p className="max-w-3xl text-muted-foreground">
        {subject.needsReviewCount > 0
          ? `${subject.needsReviewCount} ${
              subject.needsReviewCount === 1
                ? "question needs"
                : "questions need"
            } review based on your latest submitted answers.`
          : "You’re all caught up. Review topics and quiz activity for this subject here."}
      </p>
      <div className="flex justify-end">
        <Button asChild>
          <Link
            href={`/materials/new?${new URLSearchParams({
              subject: subject.slug,
            }).toString()}`}
          >
            Add material
          </Link>
        </Button>
      </div>

      <Card>
        <CardContent className="grid divide-y p-0 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          <div className="p-5">
            <p className="text-sm text-muted-foreground">Quizzes</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
              {subject.quizCount}
            </p>
          </div>
          <div className="p-5">
            <p className="text-sm text-muted-foreground">Submitted attempts</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
              {subject.submittedAttemptCount}
            </p>
          </div>
          <div className="p-5">
            <p className="text-sm text-muted-foreground">Average score</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
              {formatScore(subject.averageScore)}
            </p>
          </div>
          <div className="p-5">
            <p className="text-sm text-muted-foreground">Needs review</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
              {subject.needsReviewCount}
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]">
        <Card className="overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <BookOpen className="h-4 w-4" aria-hidden />
              Topics
            </CardTitle>
            <Link
              href={`/subjects/${subject.slug}/topics`}
              className="inline-flex items-center gap-1 rounded text-sm text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              All topics <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </CardHeader>
          {topics.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[34rem] text-left text-sm">
                <thead className="border-y bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-medium">
                      Topic
                    </th>
                    <th scope="col" className="px-5 py-3 font-medium">
                      Materials
                    </th>
                    <th scope="col" className="px-5 py-3 font-medium">
                      Quizzes
                    </th>
                    <th scope="col" className="px-5 py-3 font-medium">
                      Latest score
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {topics.slice(0, 6).map((topic) => (
                    <tr key={topic.id}>
                      <th scope="row" className="px-5 py-3 font-medium">
                        <Link
                          href={`/subjects/${subject.slug}/topics/${topic.id}`}
                          className="rounded-sm hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
            <CardContent className="space-y-3 pt-0">
              <p className="text-sm text-muted-foreground">
                No topics yet. Add a topic to organize materials and quizzes.
              </p>
              <Button asChild size="sm" variant="outline">
                <Link
                  href={`/materials/new?${new URLSearchParams({
                    subject: subject.slug,
                  }).toString()}`}
                >
                  Add material
                </Link>
              </Button>
            </CardContent>
          )}
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardList className="h-4 w-4" aria-hidden />
              Recent quiz activity
            </CardTitle>
          </CardHeader>
          {recentAttempts.length > 0 ? (
            <ul className="divide-y">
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
                    <p className="mt-1 text-xs text-muted-foreground">
                      {quiz.topicDeleted
                        ? "Topic deleted"
                        : (quiz.topicName ?? "All topics")}{" "}
                      · {formatDate(quiz.lastAttemptAt)}
                    </p>
                  </div>
                  <Badge variant="secondary" className="shrink-0 tabular-nums">
                    {formatScore(quiz.latestScore)}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : (
            <CardContent className="pt-0 text-sm text-muted-foreground">
              No quiz attempts yet. Generate your first quiz from a topic.
            </CardContent>
          )}
          {subject.needsReviewCount > 0 && (
            <div className="border-t px-5 py-4">
              <Link
                href={`/subjects/${subject.slug}/review`}
                className="inline-flex items-center gap-2 text-sm font-medium text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
