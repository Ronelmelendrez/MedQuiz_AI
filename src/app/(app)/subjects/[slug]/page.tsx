import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { connection } from "next/server";
import {
  getSubjectQuizzes,
  getSubjectWorkspaceBySlug,
  getWorkspaceTopics,
  SubjectOverviewView,
} from "@/features/subjects";

export const metadata: Metadata = {
  title: "Subject overview",
  description:
    "View subject progress, topics, recent quizzes, and review priorities.",
};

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

  const [topics, quizPage] = await Promise.all([
    getWorkspaceTopics(subject.id),
    getSubjectQuizzes(subject.id, { limit: 20 }),
  ]);

  return (
    <SubjectOverviewView subject={subject} topics={topics} quizzes={quizPage.items} />
  );
}
