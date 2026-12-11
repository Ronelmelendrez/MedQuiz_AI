import { createClient } from "@/server/supabase/server";
import type { TopicOverview } from "../schemas/subject";

export async function getTopicsWithCounts(
  subjectId: string,
): Promise<TopicOverview[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("topic_library_counts")
    .select(
      "topic_id,subject_id,topic_name,material_count,ready_count,processing_count,last_activity,last_quiz_at",
    )
    .eq("subject_id", subjectId)
    .order("topic_name");

  if (error) throw error;

  return (data ?? []).map((row) => ({
    id: row.topic_id,
    subjectId: row.subject_id,
    name: row.topic_name,
    materialCount: row.material_count,
    readyCount: row.ready_count,
    processingCount: row.processing_count,
    lastActivity: row.last_activity,
    lastQuizAt: row.last_quiz_at,
  }));
}
