import { redirect } from "next/navigation";
import { createClient } from "@/server/supabase/server";
import { getLibrary, LibraryView } from "@/features/subjects";
import { getMaterials, getOutlines } from "@/features/materials/server";

export default async function LibraryPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();

  if (!data?.claims?.sub) {
    redirect("/auth/login");
  }

  const [library, materials, outlines] = await Promise.all([
    getLibrary(data.claims.sub),
    getMaterials(data.claims.sub),
    getOutlines(data.claims.sub),
  ]);

  return (
    <LibraryView
      subjects={library.subjects}
      topics={library.topics}
      materials={materials}
      outlines={outlines}
    />
  );
}
