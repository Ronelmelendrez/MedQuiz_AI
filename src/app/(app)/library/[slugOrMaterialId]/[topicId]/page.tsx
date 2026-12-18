import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { z } from "zod";

export const metadata: Metadata = {
  title: "Library topic",
  description:
    "Open the topic page for this library item in your MedQuiz AI workspace.",
};

export default async function LegacyTopicRedirect({
  params,
}: {
  params: Promise<{ slugOrMaterialId: string; topicId: string }>;
}) {
  const { slugOrMaterialId, topicId } = await params;
  if (!z.string().uuid().safeParse(topicId).success) notFound();

  redirect(
    `/subjects/${encodeURIComponent(slugOrMaterialId)}/topics/${topicId}`,
  );
}
