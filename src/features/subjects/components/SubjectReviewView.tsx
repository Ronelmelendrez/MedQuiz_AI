import { Flag, FileText } from "lucide-react";
import type { SubjectReviewQuestion } from "../queries/getSubjectWorkspace";
import { Badge } from "@/shared/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";
import { RetakeQuizButton } from "./RetakeQuizButton";

type ReviewGroup = {
  quizId: string;
  quizName: string | null;
  jobId: string;
  questions: SubjectReviewQuestion[];
};

function groupByQuiz(questions: SubjectReviewQuestion[]): ReviewGroup[] {
  const groups = new Map<string, ReviewGroup>();
  for (const question of questions) {
    const key = `${question.quizId}:${question.jobId}`;
    const group = groups.get(key) ?? {
      quizId: question.quizId,
      quizName: question.quizName,
      jobId: question.jobId,
      questions: [],
    };
    group.questions.push(question);
    groups.set(key, group);
  }
  return [...groups.values()];
}

export function SubjectReviewView({
  questions,
}: {
  questions: SubjectReviewQuestion[];
}) {
  const groups = groupByQuiz(questions);

  if (groups.length === 0) {
    return (
      <Card>
        <CardContent className="py-8">
          <p className="font-medium">No questions need review.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Missed or flagged questions appear here until a later submitted
            answer is correct and unflagged.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">
        Review shows each question’s latest submitted answer. A correct,
        unflagged answer clears it from this list.
      </p>
      {groups.map((group) => (
        <Card key={`${group.quizId}:${group.jobId}`}>
          <CardHeader className="flex flex-col justify-between gap-3 border-b sm:flex-row sm:items-center">
            <div>
              <CardTitle className="text-base">
                {group.quizName?.trim() || "Quiz"}
              </CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                {group.questions.length} question
                {group.questions.length === 1 ? "" : "s"} to revisit
              </p>
            </div>
            <div>
              <RetakeQuizButton configId={group.quizId} jobId={group.jobId} />
              <p className="mt-1 text-xs text-muted-foreground">
                Starts a new attempt on the original quiz.
              </p>
            </div>
          </CardHeader>
          <div className="divide-y">
            {group.questions.map((question) => (
              <article key={question.id} className="space-y-3 p-5">
                <div className="flex flex-wrap items-center gap-2">
                  {question.flagged && (
                    <Badge variant="outline" className="gap-1">
                      <Flag className="h-3 w-3" aria-hidden />
                      Flagged
                    </Badge>
                  )}
                  {question.sourceDeleted ? (
                    <Badge variant="secondary">Source deleted</Badge>
                  ) : (
                    <Badge variant="outline" className="gap-1">
                      <FileText className="h-3 w-3" aria-hidden />
                      {question.sourceDocument ?? "Source available"}
                      {question.sourcePage !== null
                        ? ` · Page ${question.sourcePage}`
                        : ""}
                    </Badge>
                  )}
                  {question.topic && (
                    <Badge variant="outline">{question.topic}</Badge>
                  )}
                </div>
                {question.sourceDeleted ? (
                  <p className="text-sm text-muted-foreground">
                    This question’s source was deleted. Its result remains part
                    of the original score.
                  </p>
                ) : (
                  <>
                    <h2 className="font-medium leading-6">{question.stem}</h2>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {question.choices.map((choice) => {
                        const correct = question.correct.includes(choice.id);
                        const selected =
                          question.selected?.includes(choice.id) ?? false;
                        return (
                          <div
                            key={choice.id}
                            className="rounded-md border p-3 text-sm"
                          >
                            <span className="mr-2 font-mono text-xs">
                              {choice.id}
                            </span>
                            {choice.text}
                            {correct && (
                              <span className="ml-2 font-medium">
                                Correct answer
                              </span>
                            )}
                            {selected && (
                              <span className="ml-2 text-muted-foreground">
                                Your answer
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    {question.explanation && (
                      <p className="text-sm leading-6 text-muted-foreground">
                        {question.explanation}
                      </p>
                    )}
                  </>
                )}
              </article>
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}
