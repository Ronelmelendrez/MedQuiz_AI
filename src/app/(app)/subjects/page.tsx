import { connection } from "next/server";
import type { Metadata } from "next";
import { getSubjectSummaries, SubjectLibraryView } from "@/features/subjects";

export const metadata: Metadata = {
  title: "Subjects",
  description:
    "Browse your medical study subjects and open their topics, quizzes, and review lists.",
};

export const instant = false;

export default async function SubjectsPage() {
  await connection();
  const subjects = await getSubjectSummaries();
  return <SubjectLibraryView subjects={subjects} />;
}
