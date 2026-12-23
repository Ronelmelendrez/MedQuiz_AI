import { createClient } from "@/server/supabase/server";

export async function getPasteTextEnabled() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("app_feature_flags")
    .select("enabled")
    .eq("key", "paste_text_materials")
    .maybeSingle();

  if (error) throw error;
  return data?.enabled === true;
}
