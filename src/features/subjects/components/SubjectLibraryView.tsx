"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, Plus } from "lucide-react";
import type { SubjectWorkspaceSummary } from "../queries/getSubjectWorkspace";
import { AddSubjectForm } from "./AddSubjectForm";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Card, CardContent } from "@/shared/ui/card";
import { PageHeader } from "@/shared/ui/page-header";
import { SubjectManagementMenu } from "./SubjectManagementMenu";

export function SubjectLibraryView({
  subjects,
}: {
  subjects: SubjectWorkspaceSummary[];
}) {
  return (
    <section className="space-y-6">
      <PageHeader
        title="Subjects"
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href="/materials/new">Add material</Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                document
                  .getElementById("add-custom-subject")
                  ?.scrollIntoView({ behavior: "smooth", block: "center" })
              }
            >
              <Plus />
              Add subject
            </Button>
          </div>
        }
      />
      <p className="-mt-3 max-w-2xl text-muted-foreground">
        Open a subject workspace to review its topics, quizzes, scores, and
        questions to revisit.
      </p>

      {subjects.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <BookOpen className="h-8 w-8 text-muted-foreground" aria-hidden />
            <h2 className="text-lg font-semibold">Your subjects are ready</h2>
            <p className="max-w-md text-sm text-muted-foreground">
              Add a custom subject or open a subject to start organizing your
              study activity.
            </p>
            <Button asChild size="sm">
              <Link href="/materials/new">Add material</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="border-b bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">
                    Subject
                  </th>
                  <th scope="col" className="px-5 py-3 font-medium">
                    Topics
                  </th>
                  <th scope="col" className="px-5 py-3 font-medium">
                    Quizzes
                  </th>
                  <th scope="col" className="px-5 py-3 font-medium">
                    Needs review
                  </th>
                  <th scope="col" className="px-5 py-3">
                    <span className="sr-only">Subject actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {subjects.map((subject) => (
                  <tr
                    key={subject.id}
                    className={
                      subject.materialCount === 0
                        ? "text-muted-foreground"
                        : undefined
                    }
                  >
                    <th scope="row" className="px-5 py-4 font-medium">
                      <Link
                        href={`/subjects/${subject.slug}`}
                        className="inline-flex items-center gap-2 rounded-sm text-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {subject.name}
                        {!subject.isSystem && (
                          <Badge variant="secondary">Custom</Badge>
                        )}
                      </Link>
                    </th>
                    <td className="px-5 py-4 tabular-nums">
                      {subject.topicCount}
                    </td>
                    <td className="px-5 py-4 tabular-nums">
                      {subject.quizCount}
                    </td>
                    <td className="px-5 py-4">{subject.needsReviewCount}</td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <SubjectManagementMenu subject={subject} />
                        <Link
                          href={`/subjects/${subject.slug}`}
                          aria-label={`Open ${subject.name}`}
                          className="inline-flex rounded p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <ArrowRight className="h-4 w-4" aria-hidden />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card id="add-custom-subject" className="scroll-mt-24">
        <CardContent className="p-5">
          <AddSubjectForm />
        </CardContent>
      </Card>
    </section>
  );
}
