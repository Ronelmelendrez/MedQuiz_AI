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
  const questions = await getSubjectReviewQuestions(subject.id);

  return <SubjectReviewView questions={questions} />;
}
