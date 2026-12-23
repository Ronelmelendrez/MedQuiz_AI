import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { AddMaterialForm } from "@/features/materials";
import { getPasteTextEnabled } from "@/features/materials/server";
import { createTopicAction, getLibrary } from "@/features/subjects";
import { createClient } from "@/server/supabase/server";
import { PageHeader } from "@/shared/ui/page-header";

export const metadata: Metadata = {
  title: "Add material",
  description: "Add study materials to a subject and topic.",
};

export const instant = false;

export default async function NewMaterialPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string; topic?: string }>;
}) {
  await connection();
  const query = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (typeof userId !== "string") redirect("/auth/login");

  const [library, pasteTextEnabled] = await Promise.all([
    getLibrary(userId),
    getPasteTextEnabled(),
  ]);
  const requestedSubject = library.subjects.find(
    (subject) => subject.id === query.subject || subject.slug === query.subject,
  );
  const requestedTopic =
    query.topic && z.string().uuid().safeParse(query.topic).success
      ? library.topics.find((topic) => topic.id === query.topic)
      : undefined;
  const selectedSubject =
    requestedTopic &&
    (!requestedSubject || requestedTopic.subjectId === requestedSubject.id)
      ? library.subjects.find(
          (subject) => subject.id === requestedTopic.subjectId,
        )
      : requestedSubject;
  const initialTopicId =
    requestedTopic && selectedSubject?.id === requestedTopic.subjectId
      ? requestedTopic.id
      : null;

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Add material" />
      <AddMaterialForm
        subjects={library.subjects}
        topics={library.topics}
        initialSubjectId={selectedSubject?.id ?? ""}
        initialTopicId={initialTopicId}
        pasteTextEnabled={pasteTextEnabled}
        createTopic={createTopicAction}
      />
    </section>
  );
}
