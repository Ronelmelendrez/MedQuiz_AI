import { createClient } from "@/server/supabase/server";
import type {
  PrivacyDeletionProgress,
  PrivacyDeletionScope,
  PrivacySummary,
  SettingsData,
  SourceMode,
} from "../schemas/settings";

const PAGE_SIZE = 1000;
const DEFAULT_SOURCE_MODE: SourceMode = "material-only";

type SettingsMaterialRow = {
  id: string;
  file_name: string;
  byte_size: number;
  storage_path: string | null;
  created_at: string;
};

type ChunkRow = { id: string; material_id: string };
type OutlineRow = { material_id: string };
type QuestionRow = {
  id: string;
  source_chunk_ids: unknown;
  is_source_deleted: boolean;
};

export type PrivacyDeletionJobRecord = {
  id: string;
  user_id: string;
  scope: PrivacyDeletionScope;
  target_material_id: string | null;
  status: PrivacyDeletionProgress["status"];
  stage: PrivacyDeletionProgress["stage"];
  storage_paths: string[];
  file_cursor: number;
  total_files: number;
  files_deleted: number;
  affected_question_count: number;
  summary: Omit<PrivacySummary, "materials">;
  error: string | null;
};

type PageResponse<T> = {
  data: T[] | null;
  error: unknown;
};

async function getUserStoragePaths(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
) {
  const paths: string[] = [];

  async function visitFolder(prefix: string) {
    for (let offset = 0; ; offset += PAGE_SIZE) {
      const { data, error } = await supabase.storage
        .from("medquiz-materials")
        .list(prefix, { limit: PAGE_SIZE, offset });
      if (error) throw error;

      const entries = data ?? [];
      for (const entry of entries) {
        const path = `${prefix}/${entry.name}`;
        if (entry.id === null) {
          await visitFolder(path);
        } else {
          paths.push(path);
        }
      }

      if (entries.length < PAGE_SIZE) break;
    }
  }

  await visitFolder(userId);
  return paths;
}

async function getAllPages<T>(
  loadPage: (from: number, to: number) => PromiseLike<PageResponse<T>>,
): Promise<T[]> {
  const rows: T[] = [];

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await loadPage(from, from + PAGE_SIZE - 1);
    if (error) throw error;

    rows.push(...(data ?? []));
    if ((data ?? []).length < PAGE_SIZE) return rows;
  }
}

function mapJobProgress(
  job: Omit<
    PrivacyDeletionJobRecord,
    "user_id" | "storage_paths" | "file_cursor"
  >,
): PrivacyDeletionProgress {
  return {
    id: job.id,
    scope: job.scope,
    targetMaterialId: job.target_material_id,
    status: job.status,
    stage: job.stage,
    totalFiles: job.total_files,
    filesDeleted: job.files_deleted,
    affectedQuestionCount: job.affected_question_count,
    summary: job.summary,
    error: job.error,
  };
}

async function getDeletionCounts(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
) {
  const [quizResult, attemptResult, topicResult, reportResult, outlineResult] =
    await Promise.all([
      supabase
        .from("quiz_configs")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId),
      supabase
        .from("exam_sessions")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId),
      supabase
        .from("topics")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId),
      supabase
        .from("question_reports")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId),
      supabase
        .from("material_outlines")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId),
    ]);

  for (const result of [
    quizResult,
    attemptResult,
    topicResult,
    reportResult,
    outlineResult,
  ]) {
    if (result.error) throw result.error;
  }

  return {
    quizCount: quizResult.count ?? 0,
    attemptCount: attemptResult.count ?? 0,
    customTopicCount: topicResult.count ?? 0,
    reportCount: reportResult.count ?? 0,
    outlineCount: outlineResult.count ?? 0,
  };
}

export async function getSettingsRepository(
  userId: string,
): Promise<SettingsData> {
  const supabase = await createClient();
  const [
    profileResult,
    materials,
    storagePaths,
    outlines,
    chunks,
    questions,
    counts,
    jobResult,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("preferences")
      .eq("id", userId)
      .maybeSingle(),
    getAllPages<SettingsMaterialRow>((from, to) =>
      supabase
        .from("materials")
        .select("id,file_name,byte_size,storage_path,created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .range(from, to),
    ),
    getUserStoragePaths(supabase, userId),
    getAllPages<OutlineRow>((from, to) =>
      supabase
        .from("material_outlines")
        .select("material_id")
        .eq("user_id", userId)
        .range(from, to),
    ),
    getAllPages<ChunkRow>((from, to) =>
      supabase.from("material_chunks").select("id,material_id").range(from, to),
    ),
    getAllPages<QuestionRow>((from, to) =>
      supabase
        .from("questions")
        .select("id,source_chunk_ids,is_source_deleted")
        .range(from, to),
    ),
    getDeletionCounts(supabase, userId),
    supabase
      .from("privacy_deletion_jobs")
      .select(
        "id,user_id,scope,target_material_id,status,stage,storage_paths,file_cursor,total_files,files_deleted,affected_question_count,summary,error",
      )
      .eq("user_id", userId)
      .in("status", ["queued", "running", "failed"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (profileResult.error) throw profileResult.error;
  if (jobResult.error) throw jobResult.error;

  const profilePreferences = profileResult.data?.preferences as {
    default_source_mode?: unknown;
    selected_subject_ids?: unknown;
  } | null;
  const defaultSourceMode =
    profilePreferences?.default_source_mode === "reference-assisted"
      ? "reference-assisted"
      : DEFAULT_SOURCE_MODE;
  const selectedSubjectIds = Array.isArray(
    profilePreferences?.selected_subject_ids,
  )
    ? profilePreferences.selected_subject_ids.filter(
        (subjectId): subjectId is string => typeof subjectId === "string",
      )
    : [];

  const chunksByMaterial = new Map<string, Set<string>>();
  for (const chunk of chunks) {
    const ids = chunksByMaterial.get(chunk.material_id) ?? new Set<string>();
    ids.add(chunk.id);
    chunksByMaterial.set(chunk.material_id, ids);
  }

  const materialsWithOutlines = new Set(
    outlines.map((outline) => outline.material_id),
  );
  const materialQuestionCounts = new Map<string, number>();
  const materialByChunkId = new Map<string, string>();
  for (const [materialId, chunkIds] of chunksByMaterial) {
    for (const chunkId of chunkIds) materialByChunkId.set(chunkId, materialId);
  }

  for (const question of questions) {
    if (
      question.is_source_deleted ||
      !Array.isArray(question.source_chunk_ids)
    ) {
      continue;
    }

    const affectedMaterialIds = new Set<string>();
    for (const chunkId of question.source_chunk_ids) {
      if (typeof chunkId !== "string") continue;
      const materialId = materialByChunkId.get(chunkId);
      if (materialId) affectedMaterialIds.add(materialId);
    }
    for (const materialId of affectedMaterialIds) {
      materialQuestionCounts.set(
        materialId,
        (materialQuestionCounts.get(materialId) ?? 0) + 1,
      );
    }
  }

  const summary: PrivacySummary = {
    materialCount: materials.length,
    storageObjectCount: storagePaths.length,
    chunkCount: chunks.length,
    questionCount: questions.length,
    ...counts,
    materials: materials.map((material) => ({
      id: material.id,
      fileName: material.file_name,
      byteSize: material.byte_size,
      createdAt: material.created_at,
      hasOutline: materialsWithOutlines.has(material.id),
      chunkCount: chunksByMaterial.get(material.id)?.size ?? 0,
      questionCount: materialQuestionCounts.get(material.id) ?? 0,
    })),
  };

  return {
    defaultSourceMode,
    selectedSubjectIds,
    summary,
    deletionJob: jobResult.data
      ? mapJobProgress(jobResult.data as PrivacyDeletionJobRecord)
      : null,
  };
}

export async function saveDefaultSourceModeRepository(
  userId: string,
  sourceMode: SourceMode,
) {
  const supabase = await createClient();
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("preferences")
    .eq("id", userId)
    .single();

  if (profileError) throw profileError;

  const currentPreferences =
    profile.preferences &&
    typeof profile.preferences === "object" &&
    !Array.isArray(profile.preferences)
      ? (profile.preferences as Record<string, unknown>)
      : {};
  const { error } = await supabase
    .from("profiles")
    .update({
      preferences: {
        ...currentPreferences,
        default_source_mode: sourceMode,
      },
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId);

  if (error) throw error;
}

export async function createPrivacyDeletionJobRepository(input: {
  userId: string;
  scope: PrivacyDeletionScope;
  targetMaterialId: string | null;
  storagePaths: string[];
  affectedQuestionCount: number;
  summary: Omit<PrivacySummary, "materials">;
}) {
  const supabase = await createClient();
  const initialStage =
    input.scope === "material"
      ? input.storagePaths.length > 0
        ? "delete_storage"
        : "redact_material_questions"
      : input.storagePaths.length > 0
        ? "delete_storage"
        : "delete_configs";

  const { data, error } = await supabase
    .from("privacy_deletion_jobs")
    .insert({
      user_id: input.userId,
      scope: input.scope,
      target_material_id: input.targetMaterialId,
      status: "queued",
      stage: initialStage,
      storage_paths: input.storagePaths,
      total_files: input.storagePaths.length,
      affected_question_count: input.affectedQuestionCount,
      summary: input.summary,
    })
    .select(
      "id,user_id,scope,target_material_id,status,stage,storage_paths,file_cursor,total_files,files_deleted,affected_question_count,summary,error",
    )
    .single();

  if (error) throw error;
  return mapJobProgress(data as PrivacyDeletionJobRecord);
}

export async function getDeletionPreparationRepository(
  userId: string,
  scope: PrivacyDeletionScope,
  targetMaterialId: string | null,
) {
  const [settings, materials] = await Promise.all([
    getSettingsRepository(userId),
    (async () => {
      const supabase = await createClient();
      return getAllPages<Pick<SettingsMaterialRow, "id" | "storage_path">>(
        (from, to) =>
          supabase
            .from("materials")
            .select("id,storage_path")
            .eq("user_id", userId)
            .range(from, to),
      );
    })(),
  ]);

  const selectedMaterials =
    scope === "material"
      ? materials.filter((material) => material.id === targetMaterialId)
      : materials;
  if (scope === "material" && selectedMaterials.length !== 1) {
    throw new Error("The selected source file could not be found.");
  }
  const storagePaths =
    scope === "material"
      ? selectedMaterials.flatMap((material) =>
          material.storage_path ? [material.storage_path] : [],
        )
      : await getUserStoragePaths(await createClient(), userId);

  const materialSummaries =
    scope === "material"
      ? settings.summary.materials.filter(
          (material) => material.id === targetMaterialId,
        )
      : [];
  const summary = {
    materialCount: settings.summary.materialCount,
    storageObjectCount: settings.summary.storageObjectCount,
    outlineCount: settings.summary.outlineCount,
    chunkCount: settings.summary.chunkCount,
    questionCount: settings.summary.questionCount,
    quizCount: settings.summary.quizCount,
    attemptCount: settings.summary.attemptCount,
    customTopicCount: settings.summary.customTopicCount,
    reportCount: settings.summary.reportCount,
  };

  return {
    storagePaths,
    affectedQuestionCount:
      scope === "material"
        ? (materialSummaries[0]?.questionCount ?? 0)
        : settings.summary.questionCount,
    summary,
  };
}

export async function hasActivePrivacyDeletionJobRepository(userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("privacy_deletion_jobs")
    .select("id")
    .eq("user_id", userId)
    .in("status", ["queued", "running", "failed"])
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data !== null;
}

export async function getPrivacyDeletionJobRepository(
  userId: string,
  jobId: string,
): Promise<PrivacyDeletionJobRecord> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("privacy_deletion_jobs")
    .select(
      "id,user_id,scope,target_material_id,status,stage,storage_paths,file_cursor,total_files,files_deleted,affected_question_count,summary,error",
    )
    .eq("id", jobId)
    .eq("user_id", userId)
    .single();

  if (error) throw error;
  return data as PrivacyDeletionJobRecord;
}

export async function updatePrivacyDeletionJobRepository(
  userId: string,
  jobId: string,
  updates: {
    status?: PrivacyDeletionProgress["status"];
    stage?: PrivacyDeletionProgress["stage"];
    fileCursor?: number;
    filesDeleted?: number;
    affectedQuestionCount?: number;
    storagePaths?: string[];
    targetMaterialId?: string | null;
    error?: string | null;
  },
) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("privacy_deletion_jobs")
    .update({
      ...(updates.status ? { status: updates.status } : {}),
      ...(updates.stage ? { stage: updates.stage } : {}),
      ...(updates.fileCursor !== undefined
        ? { file_cursor: updates.fileCursor }
        : {}),
      ...(updates.filesDeleted !== undefined
        ? { files_deleted: updates.filesDeleted }
        : {}),
      ...(updates.affectedQuestionCount !== undefined
        ? { affected_question_count: updates.affectedQuestionCount }
        : {}),
      ...(updates.storagePaths !== undefined
        ? { storage_paths: updates.storagePaths }
        : {}),
      ...(updates.targetMaterialId !== undefined
        ? { target_material_id: updates.targetMaterialId }
        : {}),
      ...(updates.error !== undefined ? { error: updates.error } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", jobId)
    .eq("user_id", userId);

  if (error) throw error;
}

export async function redactMaterialQuestionsRepository(materialId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(
    "redact_material_derived_questions",
    { p_material_id: materialId },
  );

  if (error) throw error;
  return data;
}

export async function deleteMaterialRecordRepository(materialId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(
    "delete_material_with_derived_questions",
    { p_material_id: materialId },
  );
  if (error) throw error;
  if (
    !data ||
    typeof data !== "object" ||
    !("ok" in data) ||
    data.ok !== true
  ) {
    throw new Error("Could not delete the material.");
  }
}

export async function deleteOwnedQuizConfigsRepository(userId: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("quiz_configs")
    .delete()
    .eq("user_id", userId);
  if (error) throw error;
}

export async function deleteOwnedMaterialsRepository(userId: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("materials")
    .delete()
    .eq("user_id", userId);
  if (error) throw error;
}

export async function deleteOwnedTopicsRepository(userId: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("topics")
    .delete()
    .eq("user_id", userId);
  if (error) throw error;
}

export async function deleteOwnedSubjectsRepository(userId: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("subjects")
    .delete()
    .eq("user_id", userId);
  if (error) throw error;
}

export async function resetProfileRepository(userId: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      display_name: null,
      school_year: null,
      onboarded_at: null,
      preferences: { default_source_mode: DEFAULT_SOURCE_MODE },
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId);

  if (error) throw error;
}

export async function setPrivacyDeletionJobStatusAsAdminRepository(
  jobId: string,
  updates: {
    status: PrivacyDeletionProgress["status"];
    stage: PrivacyDeletionProgress["stage"];
    error?: string | null;
  },
) {
  const { createAdminClient } = await import("@/server/supabase/admin");
  const admin = createAdminClient();
  const { error } = await admin
    .from("privacy_deletion_jobs")
    .update({
      status: updates.status,
      stage: updates.stage,
      error: updates.error ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", jobId);

  if (error) throw error;
}

export function toPrivacyDeletionProgress(
  job: PrivacyDeletionJobRecord,
): PrivacyDeletionProgress {
  return mapJobProgress(job);
}
