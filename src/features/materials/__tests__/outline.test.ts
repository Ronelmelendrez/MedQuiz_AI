import { describe, expect, it } from "vitest";
import { outlineFromHeadingText, parseOutline } from "../services/outline";

describe("topic outline service", () => {
  it("extracts and de-duplicates headings", () => {
    const items = outlineFromHeadingText(
      "Chapter 1 Cardiac Anatomy\nSection 2 Cardiac Physiology\nChapter 1 Cardiac Anatomy",
      20,
    );

    expect(items.length).toBeGreaterThan(0);
    expect(new Set(items.map((item) => item.title.toLowerCase())).size).toBe(
      items.length,
    );
  });

  it("provides fallback sections for unstructured text", () => {
    const items = outlineFromHeadingText(
      "The heart receives blood and pumps it through the circulatory system.",
      null,
    );

    expect(items.length).toBeGreaterThan(0);
  });

  it("validates edited outlines", () => {
    const parsed = parseOutline({
      items: [
        {
          title: "Cardiac cycle",
          startPage: 1,
          endPage: 3,
          selected: true,
        },
      ],
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects a section whose end page precedes its start page", () => {
    const parsed = parseOutline({
      items: [
        {
          title: "Cardiac cycle",
          startPage: 4,
          endPage: 2,
          selected: true,
        },
      ],
    });

    expect(parsed.success).toBe(false);
  });
});
