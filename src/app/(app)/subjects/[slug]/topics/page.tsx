import Link from "next/link";
import type { Metadata } from "next";
import { redirect, notFound } from "next/navigation";
import { connection } from "next/server";
import { Plus } from "lucide-react";
import {
  getMaterials,
  getOutlines,
  getPasteTextEnabled,
} from "@/features/materials/server";
import {
  getSubjectWorkspaceBySlug,
  getWorkspaceTopics,
  SubjectDetailView,
  type TopicOverview,
} from "@/features/subjects";
import { createClient } from "@/server/supabase/server";
import { Button } from "@/shared/ui/button";

export const metadata: Metadata = {
  title: "Subject topics",
  description:
    "Browse topics in this subject and manage study materials and quiz generation.",
};

export const instant = false;

export default async function SubjectTopicsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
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
  const topics: TopicOverview[] = workspaceTopics.map((topic) => ({
    id: topic.id,
    subjectId: topic.subjectId,
    name: topic.name,
    materialCount: topic.materialCount,
    readyCount: topic.readyCount,
    processingCount: topic.processingCount,
    lastActivity: topic.lastActivity,
    lastQuizAt: topic.latestAttemptAt,
  }));
  const materials = allMaterials.filter((material) =>
    topics.some((topic) => topic.id === material.topicId),
  );
  const outlines = allOutlines.filter((outline) =>
    materials.some((material) => material.id === outline.materialId),
  );

  return (
    <section className="space-y-5">
      <div className="flex justify-end">
        <Button asChild>
          <Link href="#subject-upload">
            Upload material <Plus />
          </Link>
        </Button>
      </div>
      <SubjectDetailView
        subject={subject}
        topics={topics}
        materials={materials}
        outlines={outlines}
        pasteTextEnabled={pasteTextEnabled}
        showHeading={false}
      />
    </section>
  );
}
