import { createClient } from "@/server/supabase/server";
import type { Subject, Topic } from "../schemas/subject";

type SubjectRepositoryClient = Awaited<ReturnType<typeof createClient>>;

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

export async function getSubjectForMutationRepository(
  supabase: SubjectRepositoryClient,
  subjectId: string,
) {
  const { data, error } = await supabase
    .from("subjects")
    .select("id,name,slug,is_system,user_id")
    .eq("id", subjectId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function getSubjectNamesRepository(
  supabase: SubjectRepositoryClient,
  userId: string,
) {
  const [customResult, systemResult] = await Promise.all([
    supabase
      .from("subjects")
      .select("id,name")
      .eq("user_id", userId)
      .eq("is_system", false),
    supabase.from("subjects").select("id,name").eq("is_system", true),
  ]);

  if (customResult.error) throw customResult.error;
  if (systemResult.error) throw systemResult.error;

  return [...(customResult.data ?? []), ...(systemResult.data ?? [])];
}

export async function countSubjectMaterialsRepository(
  supabase: SubjectRepositoryClient,
  subjectId: string,
) {
  const { count, error } = await supabase
    .from("materials")
    .select("id", { count: "exact", head: true })
    .eq("subject_id", subjectId);

  if (error) throw error;
  return count ?? 0;
}

export async function countSubjectQuizConfigsRepository(
  supabase: SubjectRepositoryClient,
  subjectId: string,
) {
  const { count, error } = await supabase
    .from("quiz_configs")
    .select("id", { count: "exact", head: true })
    .eq("subject_id", subjectId);

  if (error) throw error;
  return count ?? 0;
}

export async function countSubjectTopicsRepository(
  supabase: SubjectRepositoryClient,
  subjectId: string,
) {
  const { count, error } = await supabase
    .from("topics")
    .select("id", { count: "exact", head: true })
    .eq("subject_id", subjectId);

  if (error) throw error;
  return count ?? 0;
}

export async function renameSubjectRepository(
  supabase: SubjectRepositoryClient,
  subjectId: string,
  userId: string,
  name: string,
) {
  const { data, error } = await supabase
    .from("subjects")
    .update({ name })
    .eq("id", subjectId)
    .eq("user_id", userId)
    .eq("is_system", false)
    .select("id,name,slug,is_system")
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function deleteSubjectRepository(
  supabase: SubjectRepositoryClient,
  subjectId: string,
  userId: string,
) {
  const { data, error } = await supabase
    .from("subjects")
    .delete()
    .eq("id", subjectId)
    .eq("user_id", userId)
    .eq("is_system", false)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  return data;
}
