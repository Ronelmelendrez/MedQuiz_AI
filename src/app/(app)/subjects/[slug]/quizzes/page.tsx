import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { connection } from "next/server";
import {
  getSubjectQuizzes,
  getSubjectWorkspaceBySlug,
  SubjectQuizzesView,
} from "@/features/subjects";

export const metadata: Metadata = {
  title: "Subject quizzes",
  description:
    "Browse quizzes for this subject and continue or retake a practice session.",
};

export const instant = false;

export default async function SubjectQuizzesPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  const subject = await getSubjectWorkspaceBySlug(slug);
  if (!subject) notFound();
  const quizPage = await getSubjectQuizzes(subject.id, { limit: 20 });

  return (
    <SubjectQuizzesView
      slug={subject.slug}
      subjectId={subject.id}
      quizzes={quizPage.items}
      initialNextCursor={quizPage.nextCursor}
    />
  );
}
