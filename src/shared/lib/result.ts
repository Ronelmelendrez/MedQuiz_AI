export type AppError = {
  code:
    | "VALIDATION"
    | "UNAUTHENTICATED"
    | "FORBIDDEN"
    | "NOT_FOUND"
    | "INTERNAL"
    | "SUBJECT_NAME_EXISTS"
    | "SUBJECT_HAS_MATERIALS"
    | "SUBJECT_HAS_HISTORY"
    | "SUBJECT_PROTECTED"
    | "SUBJECT_CONFIRMATION_REQUIRED";
  message: string;
  count?: number;
};

export type Result<T> = { ok: true; value: T } | { ok: false; error: AppError };
