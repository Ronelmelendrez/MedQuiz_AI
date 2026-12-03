"use server";

import { createClient } from "@/server/supabase/server";
import type { Result } from "@/shared/lib/result";
import {
  headerSearchQuerySchema,
  type HeaderSearchResult,
} from "../schemas/search";

const MATERIAL_RESULT_LIMIT = 5;
const HISTORY_SEARCH_LIMIT = 100;
const QUIZ_RESULT_LIMIT = 5;

export async function searchContentAction(
  input: unknown,
): Promise<Result<HeaderSearchResult[]>> {
  const parsed = headerSearchQuerySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message: parsed.error.issues[0]?.message ?? "Invalid search query.",
      },
    };
  }

  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getClaims();
  if (authError) {
    return {
      ok: false,
      error: {
        code: "UNAUTHENTICATED",
        message: "Could not verify your session. Please sign in again.",
      },
    };
  }

  const userId = authData?.claims?.sub;
  if (typeof userId !== "string") {
    return {
      ok: false,
      error: {
        code: "UNAUTHENTICATED",
        message: "Please sign in to search your study content.",
      },
    };
  }

  const query = parsed.data.toLocaleLowerCase();
  const escapedQuery = parsed.data.replace(/[\\%_]/g, "\\$&");
  const pattern = `%${escapedQuery}%`;

  try {
    const [materialsResult, sessionsResult] = await Promise.all([
      supabase
        .from("materials")
        .select("id,file_name,created_at")
        .eq("user_id", userId)
        .ilike("file_name", pattern)
        .order("created_at", { ascending: false })
        .limit(MATERIAL_RESULT_LIMIT),
      supabase
        .from("exam_sessions")
        .select("id,config_id,started_at,submitted_at")
        .eq("user_id", userId)
        .order("started_at", { ascending: false })
        .limit(HISTORY_SEARCH_LIMIT),
    ]);

    if (materialsResult.error) throw materialsResult.error;
    if (sessionsResult.error) throw sessionsResult.error;

    const materialResults: HeaderSearchResult[] = (
      materialsResult.data ?? []
    ).map((material) => ({
      id: material.id,
      kind: "material",
      title: material.file_name,
      subtitle: "Study material",
      href: `/library/${material.id}`,
    }));

    const sessions = sessionsResult.data ?? [];
    if (sessions.length === 0) {
      return { ok: true, value: materialResults };
    }

    const configIds = [
      ...new Set(sessions.map((session) => session.config_id)),
    ];
    const { data: configs, error: configError } = await supabase
      .from("quiz_configs")
      .select("id,name,subject_id,topic_id,count")
      .eq("user_id", userId)
      .in("id", configIds);

    if (configError) throw configError;

    const configRows = configs ?? [];
    const subjectIds = [
      ...new Set(configRows.map((config) => config.subject_id)),
    ];
    const topicIds = [
      ...new Set(
        configRows.flatMap((config) =>
          config.topic_id ? [config.topic_id] : [],
        ),
      ),
    ];

    const [subjectsResult, topicsResult] = await Promise.all([
      subjectIds.length > 0
        ? supabase.from("subjects").select("id,name").in("id", subjectIds)
        : Promise.resolve({ data: [], error: null }),
      topicIds.length > 0
        ? supabase
            .from("topics")
            .select("id,name")
            .eq("user_id", userId)
            .in("id", topicIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (subjectsResult.error) throw subjectsResult.error;
    if (topicsResult.error) throw topicsResult.error;

    const configById = new Map(configRows.map((config) => [config.id, config]));
    const subjectById = new Map(
      (subjectsResult.data ?? []).map((subject) => [subject.id, subject.name]),
    );
    const topicById = new Map(
      (topicsResult.data ?? []).map((topic) => [topic.id, topic.name]),
    );

    const quizResults = sessions.flatMap<HeaderSearchResult>((session) => {
      const config = configById.get(session.config_id);
      if (!config) {
        throw new Error(
          `Quiz configuration ${session.config_id} was not found.`,
        );
      }

      const title = config.name || `${config.count}-question quiz`;
      const subject = subjectById.get(config.subject_id) ?? "Subject";
      const topic = config.topic_id
        ? (topicById.get(config.topic_id) ?? "Topic")
        : "All topics";
      if (
        ![title, subject, topic].some((value) =>
          value.toLocaleLowerCase().includes(query),
        )
      ) {
        return [];
      }

      return [
        {
          id: session.id,
          kind: "quiz",
          title,
          subtitle: `${subject} · ${topic} · ${session.submitted_at ? "Completed" : "In progress"}`,
          href: session.submitted_at
            ? `/results/${session.id}`
            : `/exam/${session.id}`,
        },
      ];
    });

    return {
      ok: true,
      value: [...materialResults, ...quizResults.slice(0, QUIZ_RESULT_LIMIT)],
    };
  } catch (error) {
    console.error("Header search failed", error);
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "Search could not be completed. Please try again.",
      },
    };
  }
}
