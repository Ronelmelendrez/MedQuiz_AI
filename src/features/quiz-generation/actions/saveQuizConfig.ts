"use server";

import { revalidatePath } from "next/cache";
import type { Result } from "@/shared/lib/result";
import { createClient } from "@/server/supabase/server";
import { parseOutline } from "@/features/materials";
import { parseQuizConfig } from "../services/quiz-config";
import { createQuizConfigRepository } from "../repositories/quiz-configRepository";
import type { QuizConfig } from "../schemas/quiz-config";

export async function saveQuizConfigAction(
  input: unknown,
): Promise<Result<QuizConfig>> {
  const parsed = parseQuizConfig(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message:
          parsed.error.issues[0]?.message ?? "Invalid quiz configuration.",
      },
    };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;

  if (!userId) {
    return {
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Please sign in again." },
    };
  }

  if (
    parsed.data.topicId &&
    !(
      await supabase
        .from("topics")
        .select("id")
        .eq("id", parsed.data.topicId)
        .eq("user_id", userId)
        .maybeSingle()
    ).data
  ) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "That topic is not available." },
    };
  }

  if (parsed.data.sourceSections.length === 0) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message: "Select a study material before generating.",
      },
    };
  }

  const materialIds = [
    ...new Set(parsed.data.sourceSections.map((source) => source.materialId)),
  ];
  const { data: sourceMaterials, error: materialsError } = await supabase
    .from("materials")
    .select("id,topic_id,status,page_count")
    .eq("user_id", userId)
    .in("id", materialIds);

  if (materialsError) {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "Could not verify the study source.",
      },
    };
  }

  const materialsById = new Map(
    (sourceMaterials ?? []).map((material) => [material.id, material]),
  );
  if (materialsById.size !== materialIds.length) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "One or more selected materials are not available.",
      },
    };
  }

  const topicIds = [
    ...new Set((sourceMaterials ?? []).map((material) => material.topic_id)),
  ];
  const { data: sourceTopics, error: topicsError } = await supabase
    .from("topics")
    .select("id,subject_id")
    .eq("user_id", userId)
    .in("id", topicIds);

  if (topicsError) {
    return {
      ok: false,
      error: { code: "INTERNAL", message: "Could not verify the study topic." },
    };
  }

  const topicsById = new Map(
    (sourceTopics ?? []).map((topic) => [topic.id, topic]),
  );

  for (const source of parsed.data.sourceSections) {
    const material = materialsById.get(source.materialId);
    if (!material || material.status !== "ready") {
      return {
        ok: false,
        error: {
          code: "VALIDATION",
          message: "Selected material is not ready for quiz generation.",
        },
      };
    }

    const materialTopic = topicsById.get(material.topic_id);
    if (
      !materialTopic ||
      materialTopic.subject_id !== parsed.data.subjectId ||
      (parsed.data.topicId && materialTopic.id !== parsed.data.topicId)
    ) {
      return {
        ok: false,
        error: {
          code: "FORBIDDEN",
          message: "Selected material does not belong to this subject.",
        },
      };
    }

    if (
      (source.pageRangeStart !== null || source.pageRangeEnd !== null) &&
      material.page_count === null
    ) {
      return {
        ok: false,
        error: {
          code: "VALIDATION",
          message: "Page ranges are not available for this material.",
        },
      };
    }

    if (
      material.page_count !== null &&
      ((source.pageRangeStart ?? 1) > material.page_count ||
        (source.pageRangeEnd ?? material.page_count) > material.page_count)
    ) {
      return {
        ok: false,
        error: {
          code: "VALIDATION",
          message: "Page range exceeds the material's page count.",
        },
      };
    }

    if (source.scope !== "section") continue;

    const { data: outline, error: outlineError } = await supabase
      .from("material_outlines")
      .select("items,status")
      .eq("material_id", source.materialId)
      .eq("user_id", userId)
      .maybeSingle();

    if (outlineError) {
      return {
        ok: false,
        error: {
          code: "INTERNAL",
          message: "Could not verify the selected section.",
        },
      };
    }

    const parsedOutline = outline
      ? parseOutline({ items: outline.items })
      : null;
    const selectedSection = parsedOutline?.success
      ? parsedOutline.data.items.find(
          (item, index) =>
            item.title === source.title &&
            item.selected &&
            (source.sectionId
              ? item.id === source.sectionId
              : source.sectionIndex === null || index === source.sectionIndex),
        )
      : null;

    if (outline?.status !== "confirmed" || !selectedSection) {
      return {
        ok: false,
        error: {
          code: "VALIDATION",
          message: "Choose a confirmed section from the selected material.",
        },
      };
    }

    const effectiveStart = Math.max(
      selectedSection.startPage ?? 1,
      source.pageRangeStart ?? 1,
    );
    const effectiveEnd = Math.min(
      selectedSection.endPage ?? material.page_count ?? Number.MAX_SAFE_INTEGER,
      source.pageRangeEnd ?? material.page_count ?? Number.MAX_SAFE_INTEGER,
    );
    if (effectiveStart > effectiveEnd) {
      return {
        ok: false,
        error: {
          code: "VALIDATION",
          message: "The selected page range does not overlap this section.",
        },
      };
    }
  }

  try {
    const config = await createQuizConfigRepository(userId, parsed.data);
    revalidatePath("/generate");
    return { ok: true, value: config };
  } catch {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "Could not save the quiz configuration.",
      },
    };
  }
}
