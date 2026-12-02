import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/server/supabase/server";
import { getLibrary } from "@/features/subjects";
import { getOutlines, getMaterials } from "@/features/materials/server";
import { getQuizConfigs, QuizConfigForm } from "@/features/quiz-generation";

async function GeneratePageContent() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  if (!userId) {
    redirect("/auth/login");
  }

  const [library, materials, outlines, recentConfigs] = await Promise.all([
    getLibrary(userId),
    getMaterials(userId),
    getOutlines(userId),
    getQuizConfigs(userId),
  ]);

  const materialNames = new Map(
    materials.map((material) => [material.id, material.fileName]),
  );

  return (
    <QuizConfigForm
      subjects={library.subjects}
      topics={library.topics}
      outlines={outlines.map((outline) => ({
        ...outline,
        materialName:
          materialNames.get(outline.materialId) ?? "Source document",
      }))}
      recentConfigs={recentConfigs}
    />
  );
}

export default function GeneratePage() {
  return (
    <Suspense
      fallback={
        <p aria-live="polite" className="text-muted-foreground">
          Loading quiz setup...
        </p>
      }
    >
      <GeneratePageContent />
    </Suspense>
  );
}
