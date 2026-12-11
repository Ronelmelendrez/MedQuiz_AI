import { createClient } from "@/server/supabase/server";
import type { Subject, Topic } from "../schemas/subject";

export type LibraryRecord = {
  subjects: Subject[];
  topics: Topic[];
};

export async function getLibraryRepository(
  userId: string,
): Promise<LibraryRecord> {
  const supabase = await createClient();

  const [systemResult, customResult, topicsResult] = await Promise.all([
    supabase
      .from("subjects")
      .select("id,name,slug,is_system")
      .eq("is_system", true)
      .order("name"),
    supabase
      .from("subjects")
      .select("id,name,slug,is_system")
      .eq("user_id", userId)
      .eq("is_system", false)
      .order("name"),
    supabase
      .from("topics")
      .select("id,subject_id,name")
      .eq("user_id", userId)
      .order("name"),
  ]);

  if (systemResult.error) throw systemResult.error;
  if (customResult.error) throw customResult.error;
  if (topicsResult.error) throw topicsResult.error;

  const subjects: Subject[] = [
    ...(systemResult.data ?? []).map((subject) => ({
      id: subject.id,
      name: subject.name,
      slug: subject.slug,
      isSystem: subject.is_system,
    })),
    ...(customResult.data ?? []).map((subject) => ({
      id: subject.id,
      name: subject.name,
      slug: subject.slug,
      isSystem: subject.is_system,
    })),
  ];

  const topics: Topic[] = (topicsResult.data ?? []).map((topic) => ({
    id: topic.id,
    subjectId: topic.subject_id,
    name: topic.name,
  }));

  return { subjects, topics };
}

export async function addTopicRepository(
  userId: string,
  subjectId: string,
  name: string,
) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("topics")
    .insert({
      subject_id: subjectId,
      name,
      user_id: userId,
    })
    .select("id,subject_id,name")
    .single();

  if (error) throw error;

  return {
    id: data.id,
    subjectId: data.subject_id,
    name: data.name,
  };
}
