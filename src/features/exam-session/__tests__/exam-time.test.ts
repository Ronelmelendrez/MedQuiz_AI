import { describe, expect, it } from "vitest";
import {
  formatRemainingExamTime,
  getExamTimeLimitSeconds,
  getRemainingExamSeconds,
  normalizeStoredExamTimeLimit,
} from "../services/exam-time";

describe("exam time", () => {
  it("uses per-question seconds for standard and vignette exams", () => {
    expect(getExamTimeLimitSeconds(30, false)).toBe(1950);
    expect(getExamTimeLimitSeconds(30, true)).toBe(3150);
    expect(getExamTimeLimitSeconds(null, false)).toBeNull();
  });

  it("converts existing minute-scaled limits and subtracts elapsed time", () => {
    const startedAt = Date.parse("2026-12-05T08:00:00.000Z");
    const oldLimit = 30 * 105 * 60;

    expect(normalizeStoredExamTimeLimit(oldLimit)).toBe(3150);
    expect(
      getRemainingExamSeconds(
        oldLimit,
        new Date(startedAt).toISOString(),
        startedAt + 24_000,
      ),
    ).toBe(3126);
  });

  it("formats hours only when needed", () => {
    expect(formatRemainingExamTime(3126)).toBe("52:06");
    expect(formatRemainingExamTime(3907)).toBe("01:05:07");
  });
});
