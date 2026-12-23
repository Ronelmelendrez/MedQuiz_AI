"use server";

import { z } from "zod";
import { createClient } from "@/server/supabase/server";
import type { Result } from "@/shared/lib/result";
import type { BreadcrumbItem } from "@/shared/ui/breadcrumb";

const pathnameSchema = z
  .string()
  .regex(/^\/(?:library|subjects)(?:\/[^/]+){0,3}$/);

function failure(): Result<BreadcrumbItem[]> {
  return {
    ok: false,
    error: { code: "INTERNAL", message: "Could not load this location." },
  };
}

export async function getLibraryBreadcrumbAction(
  input: unknown,
): Promise<Result<BreadcrumbItem[]>> {
  const parsed = pathnameSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Invalid subject location." },
    };
  }

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();
  if (typeof authData?.claims?.sub !== "string") {
    return {
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Please sign in again." },
    };
  }

  const segments = parsed.data.split("/").filter(Boolean);
  if (segments[0] === "subjects") {
    if (segments.length === 1) {
      return { ok: true, value: [{ label: "Subjects" }] };
    }

    const { data: subject, error: subjectError } = await supabase
      .from("subjects")
      .select("id,name,slug")
      .eq("slug", segments[1])
      .maybeSingle();

    if (subjectError) return failure();
    if (!subject) return { ok: true, value: [] };

    const items: BreadcrumbItem[] = [
      { label: "Subjects", href: "/subjects" },
      { label: subject.name, href: `/subjects/${subject.slug}` },
    ];

    if (segments.length === 2) {
      items[1] = { label: subject.name };
      return { ok: true, value: items };
    }

    if (segments[2] === "topics") {
      const topicsItem: BreadcrumbItem = {
        label: "Topics",
        href: `/subjects/${subject.slug}/topics`,
      };

      if (segments.length === 3) {
        return { ok: true, value: [...items, { label: "Topics" }] };
      }

      if (!z.string().uuid().safeParse(segments[3]).success) {
        return { ok: true, value: [] };
      }

      const { data: topic, error: topicError } = await supabase
        .from("topics")
        .select("id,name")
        .eq("id", segments[3])
        .eq("subject_id", subject.id)
        .maybeSingle();

      if (topicError) return failure();
      if (!topic) return { ok: true, value: [] };

      return {
        ok: true,
        value: [...items, topicsItem, { label: topic.name }],
      };
    }

    if (segments.length === 3 && segments[2] === "quizzes") {
      return { ok: true, value: [...items, { label: "Quizzes" }] };
    }

    if (segments.length === 3 && segments[2] === "review") {
      return { ok: true, value: [...items, { label: "Review" }] };
    }

    return { ok: true, value: [] };
  }

  if (
    segments.length !== 2 ||
    !z.string().uuid().safeParse(segments[1]).success
  ) {
    return { ok: true, value: [] };
  }

  const { data: material, error: materialError } = await supabase
    .from("materials")
    .select("id,file_name,subject_id,topic_id")
    .eq("id", segments[1])
    .maybeSingle();

  if (materialError) return failure();
  if (!material) return { ok: true, value: [] };

  const { data: subject, error: subjectError } = await supabase
    .from("subjects")
    .select("name,slug")
    .eq("id", material.subject_id)
    .maybeSingle();

  if (subjectError) return failure();
  if (!subject) return { ok: true, value: [] };

  const items: BreadcrumbItem[] = [
    { label: "Subjects", href: "/subjects" },
    { label: subject.name, href: `/subjects/${subject.slug}` },
  ];

  if (material.topic_id) {
    const { data: topic, error: topicError } = await supabase
      .from("topics")
      .select("id,name")
      .eq("id", material.topic_id)
      .eq("subject_id", material.subject_id)
      .maybeSingle();

    if (topicError) return failure();
    if (topic) {
      items.push(
        { label: "Topics", href: `/subjects/${subject.slug}/topics` },
        {
          label: topic.name,
          href: `/subjects/${subject.slug}/topics/${topic.id}`,
        },
      );
    } else {
      items.push({ label: "No topic" });
    }
  } else {
    items.push({ label: "No topic" });
  }

  return {
    ok: true,
    value: [...items, { label: material.file_name, truncate: true }],
  };
}
