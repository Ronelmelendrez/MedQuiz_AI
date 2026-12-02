export type AppError = {
  code:
    "VALIDATION" | "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "INTERNAL";
  message: string;
};

export type Result<T> = { ok: true; value: T } | { ok: false; error: AppError };
