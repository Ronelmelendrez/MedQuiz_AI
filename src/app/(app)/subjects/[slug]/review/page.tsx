import { notFound } from "next/navigation";
import { connection } from "next/server";
import {
  getSubjectReviewQuestions,
  getSubjectWorkspaceBySlug,
  SubjectReviewView,
} from "@/features/subjects";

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
  const reviewPage = await getSubjectReviewQuestions(subject.id, { limit: 20 });

  return (
    <SubjectReviewView
      subjectId={subject.id}
      questions={reviewPage.items}
      initialNextCursor={reviewPage.nextCursor}
    />
  );
}
