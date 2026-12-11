import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { SubjectQuiz } from "../queries/getSubjectWorkspace";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Card, CardContent } from "@/shared/ui/card";
import { RetakeQuizButton } from "./RetakeQuizButton";

function formatScore(score: number | null) {
  return score === null ? "—" : `${Math.round(score)}%`;
}

export function SubjectQuizzesView({
  slug,
  quizzes,
}: {
  slug: string;
  quizzes: SubjectQuiz[];
}) {
  if (quizzes.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-start gap-3 py-8">
          <p className="font-medium">No quizzes yet.</p>
          <p className="text-sm text-muted-foreground">
            Generate your first from a topic.
          </p>
          <Button asChild size="sm">
            <Link href={`/subjects/${slug}/topics`}>
              Browse topics <ArrowRight />
            </Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[52rem] text-left text-sm">
          <thead className="border-b bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th scope="col" className="px-5 py-3 font-medium">
                Quiz
              </th>
              <th scope="col" className="px-5 py-3 font-medium">
                Questions
              </th>
              <th scope="col" className="px-5 py-3 font-medium">
                Attempts
              </th>
              <th scope="col" className="px-5 py-3 font-medium">
                Latest
              </th>
              <th scope="col" className="px-5 py-3 font-medium">
                Best
              </th>
              <th scope="col" className="px-5 py-3">
                <span className="sr-only">Retake</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {quizzes.map((quiz) => (
              <tr key={quiz.id}>
                <th scope="row" className="px-5 py-4 font-medium">
                  <p>
                    {quiz.name?.trim() || `${quiz.questionCount}-question quiz`}
                  </p>
                  <p className="mt-1 text-xs font-normal text-muted-foreground">
                    {quiz.topicDeleted
                      ? "Topic deleted"
                      : (quiz.topicName ?? "All topics")}
                  </p>
                </th>
                <td className="px-5 py-4 tabular-nums">{quiz.questionCount}</td>
                <td className="px-5 py-4 tabular-nums">{quiz.attemptCount}</td>
                <td className="px-5 py-4">
                  <Badge variant="secondary" className="tabular-nums">
                    {formatScore(quiz.latestScore)}
                  </Badge>
                </td>
                <td className="px-5 py-4 tabular-nums">
                  {formatScore(quiz.bestScore)}
                </td>
                <td className="px-5 py-4 text-right">
                  <RetakeQuizButton
                    configId={quiz.id}
                    jobId={quiz.latestJobId}
                    label={quiz.attemptCount > 0 ? "Retake quiz" : "Start quiz"}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
