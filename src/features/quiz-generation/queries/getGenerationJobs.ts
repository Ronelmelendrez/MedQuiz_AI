import { createClient } from "@/server/supabase/server";

export async function getGenerationJobs(userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("generation_jobs")
    .select("id,config_id,status,stage,produced,validated,error,created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(10);

  if (error) throw error;
  return data ?? [];
}
