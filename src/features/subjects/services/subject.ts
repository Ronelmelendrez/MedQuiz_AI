import type { AppError } from "@/shared/lib/result";
import type { Subject } from "../schemas/subject";

export function getDatabaseErrorInfo(error: unknown) {
  if (typeof error !== "object" || error === null) {
    return { code: null, constraint: null, message: null };
  }

  const record = error as Record<string, unknown>;
  const code = typeof record.code === "string" ? record.code : null;
  const message = typeof record.message === "string" ? record.message : null;
  const directConstraint =
    typeof record.constraint === "string" ? record.constraint : null;
  const diagnostic = [record.message, record.details, record.hint]
    .filter((value): value is string => typeof value === "string")
    .join(" ");
  const constraint =
    directConstraint ??
    diagnostic.match(/constraint ["']([^"']+)["']/i)?.[1] ??
    null;

  return { code, constraint, message };
}

export function isSubjectNameUniqueViolation(error: {
  code: string | null;
  constraint: string | null;
  message: string | null;
}) {
  return (
    error.code === "23505" &&
    (error.constraint === "subjects_user_name_ci_uq" ||
      error.constraint === "subjects_system_name_collision" ||
      error.message === "Subject name is already in use.")
  );
}

export function isDuplicateSubjectName(
  subjects: Array<Pick<Subject, "id" | "name">>,
  name: string,
  exceptSubjectId?: string,
) {
  const normalizedName = name.trim().toLowerCase();

  return subjects.some(
    (subject) =>
      subject.id !== exceptSubjectId &&
      subject.name.trim().toLowerCase() === normalizedName,
  );
}

export function getSubjectDeleteBlocker(
  materialCount: number,
  quizConfigCount: number,
): AppError | null {
  if (materialCount > 0) {
    return {
      code: "SUBJECT_HAS_MATERIALS",
      message: "This subject still has materials.",
      count: materialCount,
    };
  }

  if (quizConfigCount > 0) {
    return {
      code: "SUBJECT_HAS_HISTORY",
      message: "This subject has quiz history.",
      count: quizConfigCount,
    };
  }

  return null;
}
