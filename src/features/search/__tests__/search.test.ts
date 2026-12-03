import { describe, expect, it } from "vitest";
import { headerSearchQuerySchema } from "../schemas/search";

describe("header search query", () => {
  it("trims valid queries", () => {
    expect(headerSearchQuerySchema.parse("  anatomy  ")).toBe("anatomy");
  });

  it("rejects queries shorter than two characters", () => {
    expect(headerSearchQuerySchema.safeParse("a").success).toBe(false);
    expect(headerSearchQuerySchema.safeParse("  ").success).toBe(false);
  });

  it("rejects queries longer than 100 characters", () => {
    expect(headerSearchQuerySchema.safeParse("a".repeat(101)).success).toBe(
      false,
    );
  });
});
