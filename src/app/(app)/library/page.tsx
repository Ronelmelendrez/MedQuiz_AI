import { redirect } from "next/navigation";
import { createClient } from "@/server/supabase/server";
import { getLibrary, LibraryView } from "@/features/subjects";

export default async function LibraryPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();

  if (!data?.claims?.sub) {
    redirect("/auth/login");
  }

  const library = await getLibrary(data.claims.sub);

  return <LibraryView subjects={library.subjects} topics={library.topics} />;
}
