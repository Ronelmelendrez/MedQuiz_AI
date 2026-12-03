import { describe, expect, it } from "vitest";
import { completeOnboardingSchema } from "../schemas/onboarding";

describe("onboarding schema", () => {
  it("accepts a school year with at least one valid subject", () => {
    const result = completeOnboardingSchema.safeParse({
      schoolYear: "Year 2",
      selectedSubjectIds: ["6aaaf7b5-bd0c-4a21-bb6a-fb9afcceec0e"],
    });

    expect(result.success).toBe(true);
  });

  it("requires a selected subject and rejects duplicate selections", () => {
    expect(
      completeOnboardingSchema.safeParse({
        schoolYear: "Year 2",
        selectedSubjectIds: [],
      }).success,
    ).toBe(false);
    expect(
      completeOnboardingSchema.safeParse({
        schoolYear: "Year 2",
        selectedSubjectIds: [
          "6aaaf7b5-bd0c-4a21-bb6a-fb9afcceec0e",
          "6aaaf7b5-bd0c-4a21-bb6a-fb9afcceec0e",
        ],
      }).success,
    ).toBe(false);
  });
});
