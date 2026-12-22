"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, Plus } from "lucide-react";
import type { SubjectWorkspaceSummary } from "../queries/getSubjectWorkspace";
import { AddSubjectForm } from "./AddSubjectForm";
import { Button } from "@/shared/ui/button";
import { Card, CardContent } from "@/shared/ui/card";
import { PageHeader } from "@/shared/ui/page-header";
import shellStyles from "@/shared/ui/app-shell.module.css";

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
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              document
                .getElementById("add-custom-subject")
                ?.scrollIntoView({ behavior: "smooth", block: "center" })
            }
            className="rounded-none border-[var(--ink)] bg-transparent font-[family-name:var(--font-rubric)] font-bold tracking-[0.08em] text-[var(--ink)] uppercase shadow-none hover:bg-[var(--paper-deep)]"
          >
            <Plus />
            Add subject
          </Button>
        }
      />
      <p className="-mt-3 max-w-2xl text-[var(--ink-soft)]">
        Open a subject workspace to review its topics, quizzes, scores, and
        questions to revisit.
      </p>

      {subjects.length === 0 ? (
        <Card className={shellStyles.sheet}>
          <CardContent className="flex flex-col items-start gap-3 px-6 py-10">
            <BookOpen
              className="h-6 w-6 text-[var(--signal-ink)]"
              aria-hidden
            />
            <h2
              className={`${shellStyles.rubricTitle} text-xl`}
            >
              Your subjects are ready
            </h2>
            <p className="max-w-md text-sm text-[var(--ink-soft)]">
              Add a custom subject or open a subject to start organizing your
              study activity.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className={shellStyles.sheet}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <thead className="border-b-2 border-[var(--ink)]">
                <tr
                  className={`${shellStyles.rubricLabel} text-[var(--ink-soft)]`}
                >
                  <th scope="col" className="px-5 py-3.5 font-semibold">
                    Subject
                  </th>
                  <th scope="col" className="px-5 py-3.5 font-semibold">
                    Topics
                  </th>
                  <th scope="col" className="px-5 py-3.5 font-semibold">
                    Quizzes
                  </th>
                  <th scope="col" className="px-5 py-3.5 font-semibold">
                    Needs review
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    <span className="sr-only">Open subject</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--rule)]">
                {subjects.map((subject) => (
                  <tr
                    key={subject.id}
                    className={
                      subject.materialCount === 0
                        ? "text-[var(--ink-soft)]"
                        : undefined
                    }
                  >
                    <th scope="row" className="px-5 py-4 font-medium">
                      <Link
                        href={`/subjects/${subject.slug}`}
                        className="inline-flex items-center gap-2 rounded-none text-[var(--ink)] hover:text-[var(--signal-ink)] focus-visible:outline-2 focus-visible:outline-[var(--signal)]"
                      >
                        {subject.name}
                        {!subject.isSystem && (
                          <span className={shellStyles.tag}>Custom</span>
                        )}
                      </Link>
                    </th>
                    <td className="px-5 py-4 tabular-nums">
                      {subject.topicCount}
                    </td>
                    <td className="px-5 py-4 tabular-nums">
                      {subject.quizCount}
                    </td>
                    <td className="px-5 py-4 tabular-nums">
                      {subject.needsReviewCount}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link
                        href={`/subjects/${subject.slug}`}
                        aria-label={`Open ${subject.name}`}
                        className="inline-flex rounded-none p-1 text-[var(--ink-soft)] hover:text-[var(--signal-ink)] focus-visible:outline-2 focus-visible:outline-[var(--signal)]"
                      >
                        <ArrowRight className="h-4 w-4" aria-hidden />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card id="add-custom-subject" className={`${shellStyles.sheet} scroll-mt-24`}>
        <CardContent className="p-5">
          <AddSubjectForm />
        </CardContent>
      </Card>
    </section>
  );
}
