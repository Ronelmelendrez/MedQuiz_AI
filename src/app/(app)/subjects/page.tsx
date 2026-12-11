import { connection } from "next/server";
import { getSubjectSummaries, SubjectLibraryView } from "@/features/subjects";

export const instant = false;

export default async function SubjectsPage() {
  await connection();
  const subjects = await getSubjectSummaries();
  return <SubjectLibraryView subjects={subjects} />;
}
