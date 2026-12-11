import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import {
  getSubjectWorkspaceBySlug,
  SubjectWorkspaceHeader,
} from "@/features/subjects";

export const instant = false;

export default async function SubjectWorkspaceLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  const subject = await getSubjectWorkspaceBySlug(slug);
  if (!subject) notFound();

  return (
    <>
      <SubjectWorkspaceHeader subject={subject} />
      {children}
    </>
  );
}
