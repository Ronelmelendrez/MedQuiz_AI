import { notFound } from "next/navigation";
import { connection } from "next/server";
import {
  getSubjectQuizzes,
  getSubjectWorkspaceBySlug,
  getWorkspaceTopics,
  SubjectOverviewView,
} from "@/features/subjects";

export const instant = false;

export default async function SubjectOverviewPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  const subject = await getSubjectWorkspaceBySlug(slug);
  if (!subject) notFound();

  const [topics, quizzes] = await Promise.all([
    getWorkspaceTopics(subject.id),
    getSubjectQuizzes(subject.id),
  ]);

  return (
    <SubjectOverviewView subject={subject} topics={topics} quizzes={quizzes} />
  );
}
