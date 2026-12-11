import { cache } from "react";
import { createClient } from "@/server/supabase/server";
import type { SubjectOverview } from "../schemas/subject";
import { getSubjectSummaries } from "./getSubjectWorkspace";

async function getSubjectOverviewImpl(): Promise<SubjectOverview[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("subject_library_counts")
    .select(
      "subject_id,subject_slug,subject_name,is_system,topic_count,material_count,ready_count,last_activity",
    )
    .order("last_activity", { ascending: false, nullsFirst: false })
    .order("subject_name");

  if (error) throw error;

  return (data ?? []).map((row) => ({
    id: row.subject_id,
    slug: row.subject_slug,
    name: row.subject_name,
    isSystem: row.is_system,
    topicCount: row.topic_count,
    materialCount: row.material_count,
    readyCount: row.ready_count,
    lastActivity: row.last_activity,
  }));
}

export const getSubjectOverview = cache(getSubjectOverviewImpl);

export async function getSidebarSubjects(): Promise<SubjectOverview[]> {
  const subjects = await getSubjectSummaries();
  return subjects
    .filter((subject) => subject.materialCount > 0)
    .slice(0, 6)
    .map((subject) => ({
      id: subject.id,
      slug: subject.slug,
      name: subject.name,
      isSystem: subject.isSystem,
      topicCount: subject.topicCount,
      materialCount: subject.materialCount,
      readyCount: subject.readyCount,
      lastActivity: subject.lastActivity,
    }));
}

export async function getSubjectBySlug(
  slug: string,
): Promise<SubjectOverview | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("subject_library_counts")
    .select(
      "subject_id,subject_slug,subject_name,is_system,topic_count,material_count,ready_count,last_activity",
    )
    .eq("subject_slug", slug)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  return {
    id: data.subject_id,
    slug: data.subject_slug,
    name: data.subject_name,
    isSystem: data.is_system,
    topicCount: data.topic_count,
    materialCount: data.material_count,
    readyCount: data.ready_count,
    lastActivity: data.last_activity,
  };
}
