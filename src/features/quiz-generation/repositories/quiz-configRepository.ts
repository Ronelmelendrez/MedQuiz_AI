import { createClient } from "@/server/supabase/server";
import type { QuizConfig, QuizConfigForm } from "../schemas/quiz-config";

export async function createQuizConfigRepository(
  userId: string,
  input: QuizConfigForm,
) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("quiz_configs")
    .insert({
      user_id: userId,
      subject_id: input.subjectId,
      topic_id: input.topicId,
      difficulty: input.difficulty,
      cognitive_level: input.cognitiveLevel,
      format: input.format,
      count: input.count,
      source_mode: input.sourceMode,
      vignettes: input.vignettes,
      explanations: input.explanations,
      source_sections: input.sourceSections,
      name: input.name || null,
    })
    .select(
      "id,user_id,subject_id,topic_id,difficulty,cognitive_level,format,count,source_mode,vignettes,explanations,source_sections,name,created_at",
    )
    .single();

  if (error) throw error;

  return {
    id: data.id,
    name: data.name ?? "",
    subjectId: data.subject_id,
    topicId: data.topic_id,
    difficulty: data.difficulty,
    cognitiveLevel: data.cognitive_level,
    format: data.format,
    count: data.count,
    sourceMode: data.source_mode,
    vignettes: data.vignettes,
    explanations: data.explanations,
    sourceSections: data.source_sections as QuizConfig["sourceSections"],
    createdAt: data.created_at,
  } as QuizConfig;
}

export async function getQuizConfigsRepository(
  userId: string,
): Promise<QuizConfig[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("quiz_configs")
    .select(
      "id,subject_id,topic_id,difficulty,cognitive_level,format,count,source_mode,vignettes,explanations,source_sections,name,created_at",
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (data ?? []).map((config) => ({
    id: config.id,
    name: config.name ?? "",
    subjectId: config.subject_id,
    topicId: config.topic_id,
    difficulty: config.difficulty,
    cognitiveLevel: config.cognitive_level,
    format: config.format,
    count: config.count,
    sourceMode: config.source_mode,
    vignettes: config.vignettes,
    explanations: config.explanations,
    sourceSections: config.source_sections as QuizConfig["sourceSections"],
    createdAt: config.created_at,
  })) as QuizConfig[];
}
