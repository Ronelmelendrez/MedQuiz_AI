import { notFound } from "next/navigation";
import { connection } from "next/server";
import {
  getSubjectQuizzes,
  getSubjectWorkspaceBySlug,
  SubjectQuizzesView,
} from "@/features/subjects";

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
  const quizzes = await getSubjectQuizzes(subject.id);

  return <SubjectQuizzesView slug={subject.slug} quizzes={quizzes} />;
}
