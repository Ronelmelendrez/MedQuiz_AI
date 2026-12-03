export type SourceMode = "material-only" | "reference-assisted";

export type SettingsMaterial = {
  id: string;
  fileName: string;
  byteSize: number;
  createdAt: string;
  hasOutline: boolean;
  chunkCount: number;
  questionCount: number;
};

export type PrivacySummary = {
  materialCount: number;
  storageObjectCount: number;
  outlineCount: number;
  chunkCount: number;
  questionCount: number;
  quizCount: number;
  attemptCount: number;
  customTopicCount: number;
  reportCount: number;
  materials: SettingsMaterial[];
};

export type PrivacyDeletionScope = "material" | "study_data" | "account";

export type PrivacyDeletionStatus =
  "queued" | "running" | "failed" | "completed";

export type PrivacyDeletionStage =
  | "delete_storage"
  | "redact_material_questions"
  | "delete_material"
  | "delete_configs"
  | "delete_materials"
  | "delete_topics"
  | "delete_subjects"
  | "reset_profile"
  | "delete_account"
  | "completed";

export type PrivacyDeletionProgress = {
  id: string;
  scope: PrivacyDeletionScope;
  targetMaterialId: string | null;
  status: PrivacyDeletionStatus;
  stage: PrivacyDeletionStage;
  totalFiles: number;
  filesDeleted: number;
  affectedQuestionCount: number;
  summary: Omit<PrivacySummary, "materials">;
  error: string | null;
};

export type SettingsData = {
  defaultSourceMode: SourceMode;
  selectedSubjectIds: string[];
  summary: PrivacySummary;
  deletionJob: PrivacyDeletionProgress | null;
};
