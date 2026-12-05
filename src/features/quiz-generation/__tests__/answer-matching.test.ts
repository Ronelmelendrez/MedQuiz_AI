import { describe, expect, it } from "vitest";
import { areChoiceSetsEqual } from "@/shared/lib/answer-matching";

describe("choice-set scoring", () => {
  it("scores multi-select answers without relying on selection order", () => {
    expect(areChoiceSetsEqual(["B", "A"], ["A", "B"])).toBe(true);
    expect(areChoiceSetsEqual(["A"], ["A", "B"])).toBe(false);
    expect(areChoiceSetsEqual(null, ["A"])).toBe(false);
  });
});
