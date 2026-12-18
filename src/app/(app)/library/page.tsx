import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/server/supabase/server";

export const metadata: Metadata = {
  title: "Library",
  description:
    "Browse subjects, topics, and study materials in your MedQuiz AI library.",
};

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { subjectId } = await searchParams;
  if (typeof subjectId === "string") {
    const supabase = await createClient();
    const { data: subject, error } = await supabase
      .from("subjects")
      .select("slug")
      .eq("id", subjectId)
      .maybeSingle();
    if (error) throw error;
    if (subject) redirect(`/subjects/${subject.slug}`);
  }

  redirect("/subjects");
}
