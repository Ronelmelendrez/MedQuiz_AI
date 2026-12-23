import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { connection } from "next/server";
import { z } from "zod";
import {
  getMaterials,
  getOutlines,
  getPasteTextEnabled,
} from "@/features/materials/server";
import {
  getSubjectWorkspaceBySlug,
  getWorkspaceTopics,
  TopicDetailView,
} from "@/features/subjects";
import { createClient } from "@/server/supabase/server";

export const metadata: Metadata = {
  title: "Topic",
  description:
    "Review topic materials, outlines, and quiz options for this medical subject.",
};

export const instant = false;

export default async function SubjectTopicPage({
  params,
}: {
  params: Promise<{ slug: string; topicId: string }>;
}) {
  await connection();
  const { slug, topicId } = await params;
  if (!z.string().uuid().safeParse(topicId).success) notFound();

  const subject = await getSubjectWorkspaceBySlug(slug);
  if (!subject) notFound();

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (typeof userId !== "string") redirect("/auth/login");

  const [workspaceTopics, allMaterials, allOutlines, pasteTextEnabled] =
    await Promise.all([
      getWorkspaceTopics(subject.id),
      getMaterials(userId),
      getOutlines(userId),
      getPasteTextEnabled(),
    ]);
  const workspaceTopic = workspaceTopics.find((topic) => topic.id === topicId);
  if (!workspaceTopic) notFound();

  const materials = allMaterials.filter(
    (material) => material.topicId === workspaceTopic.id,
  );
  const outlines = allOutlines.filter((outline) =>
    materials.some((material) => material.id === outline.materialId),
  );

  return (
    <TopicDetailView
      subject={subject}
      topic={{
        id: workspaceTopic.id,
        subjectId: workspaceTopic.subjectId,
        name: workspaceTopic.name,
        materialCount: workspaceTopic.materialCount,
        readyCount: workspaceTopic.readyCount,
        processingCount: workspaceTopic.processingCount,
        lastActivity: workspaceTopic.lastActivity,
        lastQuizAt: workspaceTopic.latestAttemptAt,
      }}
      materials={materials}
      outlines={outlines}
      pasteTextEnabled={pasteTextEnabled}
      showHeading={false}
    />
  );
}
