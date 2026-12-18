import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { connection } from "next/server";
import {
  getSubjectReviewQuestions,
  getSubjectReviewFilterOptions,
  getSubjectWorkspaceBySlug,
  SubjectReviewView,
} from "@/features/subjects";

export const metadata: Metadata = {
  title: "Subject review",
  description:
    "Review missed or flagged questions for this subject and filter by topic or quiz.",
};

export const instant = false;

export default async function SubjectReviewPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  const subject = await getSubjectWorkspaceBySlug(slug);
  if (!subject) notFound();
  const [reviewPage, filterOptions] = await Promise.all([
    getSubjectReviewQuestions(subject.id, { limit: 20 }),
    getSubjectReviewFilterOptions(subject.id),
  ]);

  return (
    <SubjectReviewView
      subjectId={subject.id}
      questions={reviewPage.items}
      initialNextCursor={reviewPage.nextCursor}
      filterOptions={filterOptions}
    />
  );
}
