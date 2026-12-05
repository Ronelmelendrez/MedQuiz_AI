const MAX_EXAM_TIME_LIMIT_SECONDS = 100 * 105;

export function getExamTimeLimitSeconds(
  questionCount: number | null,
  hasVignettes: boolean,
) {
  if (questionCount === null) return null;
  return questionCount * (hasVignettes ? 105 : 65);
}

export function normalizeStoredExamTimeLimit(timeLimit: number | null) {
  if (timeLimit === null) return null;
  if (!Number.isSafeInteger(timeLimit) || timeLimit < 0) {
    throw new Error("The stored exam time limit is invalid.");
  }

  if (timeLimit > MAX_EXAM_TIME_LIMIT_SECONDS && timeLimit % 60 === 0) {
    return timeLimit / 60;
  }

  return timeLimit;
}

export function getRemainingExamSeconds(
  timeLimit: number | null,
  startedAt: string,
  now = Date.now(),
) {
  const normalizedLimit = normalizeStoredExamTimeLimit(timeLimit);
  if (normalizedLimit === null) return null;

  const startedAtMilliseconds = Date.parse(startedAt);
  if (!Number.isFinite(startedAtMilliseconds)) {
    throw new Error("The exam start time is invalid.");
  }

  const elapsedSeconds = Math.max(
    0,
    Math.floor((now - startedAtMilliseconds) / 1000),
  );
  return Math.max(0, normalizedLimit - elapsedSeconds);
}

export function formatRemainingExamTime(seconds: number) {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const remainingSeconds = safeSeconds % 60;
  const paddedMinutes = minutes.toString().padStart(2, "0");
  const paddedSeconds = remainingSeconds.toString().padStart(2, "0");

  return hours > 0
    ? `${hours.toString().padStart(2, "0")}:${paddedMinutes}:${paddedSeconds}`
    : `${paddedMinutes}:${paddedSeconds}`;
}
