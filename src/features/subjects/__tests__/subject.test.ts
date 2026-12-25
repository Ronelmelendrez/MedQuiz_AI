import { describe, expect, it } from "vitest";
import {
  getSubjectDeleteBlocker,
  isDuplicateSubjectName,
  isSubjectNameUniqueViolation,
} from "../services/subject";
import { renameSubjectSchema } from "../schemas/subject";

describe("subject service", () => {
  it("finds custom and predefined name conflicts case-insensitively", () => {
    expect(
      isDuplicateSubjectName(
        [
          { id: "custom", name: "Emergency Medicine" },
          { id: "system", name: "Histology" },
        ],
        "  emergency medicine ",
      ),
    ).toBe(true);

    expect(
      isDuplicateSubjectName(
        [{ id: "system", name: "Histology" }],
        "histology",
      ),
    ).toBe(true);
  });

  it("allows the current subject's existing name", () => {
    expect(
      isDuplicateSubjectName(
        [{ id: "current", name: "Histology" }],
        "histology",
        "current",
      ),
    ).toBe(false);
  });

  it("trims and validates renamed subject names from 1 to 60 characters", () => {
    const subjectId = "77777777-7777-4777-8777-777777777701";

    expect(
      renameSubjectSchema.parse({ subjectId, name: "  Histology  " }).name,
    ).toBe("Histology");
    expect(
      renameSubjectSchema.safeParse({ subjectId, name: " " }).success,
    ).toBe(false);
    expect(
      renameSubjectSchema.safeParse({
        subjectId,
        name: "a".repeat(61),
      }).success,
    ).toBe(false);
  });

  it("recognizes custom-name collisions from database constraint errors", () => {
    expect(
      isSubjectNameUniqueViolation({
        code: "23505",
        constraint: null,
        message: "Subject name is already in use.",
      }),
    ).toBe(true);
    expect(
      isSubjectNameUniqueViolation({
        code: "23505",
        constraint: "subjects_user_name_ci_uq",
        message: null,
      }),
    ).toBe(true);
    expect(
      isSubjectNameUniqueViolation({
        code: "23505",
        constraint: "subjects_slug_key",
        message: "duplicate slug",
      }),
    ).toBe(false);
  });

  it("blocks deletion for materials before quiz history", () => {
    expect(getSubjectDeleteBlocker(3, 2)).toEqual({
      code: "SUBJECT_HAS_MATERIALS",
      message: "This subject still has materials.",
      count: 3,
    });
  });

  it("blocks deletion for quiz history when no materials remain", () => {
    expect(getSubjectDeleteBlocker(0, 1)).toEqual({
      code: "SUBJECT_HAS_HISTORY",
      message: "This subject has quiz history.",
      count: 1,
    });
  });

  it("allows an empty subject to proceed to confirmation", () => {
    expect(getSubjectDeleteBlocker(0, 0)).toBeNull();
  });
});
