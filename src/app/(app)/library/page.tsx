import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/server/supabase/server";
import { getLibrary, LibraryView } from "@/features/subjects";
import { getMaterials, getOutlines } from "@/features/materials/server";

async function LibraryContent() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  if (!userId) {
    redirect("/auth/login");
  }

  const [library, materials, outlines] = await Promise.all([
    getLibrary(userId),
    getMaterials(userId),
    getOutlines(userId),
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

export default function LibraryPage() {
  return (
    <Suspense
      fallback={
        <p aria-live="polite" className="text-muted-foreground">
          Loading your library...
        </p>
      }
    >
      <LibraryContent />
    </Suspense>
  );
}
