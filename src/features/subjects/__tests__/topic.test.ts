import { describe, expect, it } from "vitest";
import { isDuplicateTopic, normalizeTopicInput } from "../services/topic";

describe("topic service", () => {
  it("normalizes and validates a topic", () => {
    const result = normalizeTopicInput({
      subjectId: "6aaaf7b5-bd0c-4a21-bb6a-fb9afcceec0e",
      name: "  Cardiac cycle  ",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe("Cardiac cycle");
    }
  });

  it("rejects an empty topic", () => {
    const result = normalizeTopicInput({
      subjectId: "6aaaf7b5-bd0c-4a21-bb6a-fb9afcceec0e",
      name: " ",
    });

    expect(result.success).toBe(false);
  });

  it("detects duplicate topics case-insensitively", () => {
    const result = isDuplicateTopic(
      [
        {
          subjectId: "6aaaf7b5-bd0c-4a21-bb6a-fb9afcceec0e",
          name: "Cardiac Cycle",
        },
      ],
      {
        subjectId: "6aaaf7b5-bd0c-4a21-bb6a-fb9afcceec0e",
        name: "cardiac cycle",
      },
    );

    expect(result).toBe(true);
  });
});
