import { describe, expect, it } from "vitest";
import { decodeCursor, encodeCursor } from "./cursor";

describe("pagination cursor", () => {
  it("round-trips a valid quiz history cursor", () => {
    const payload = {
      startedAt: "2026-12-14T10:00:00.000Z",
      id: "55555555-5555-4555-8555-555555555555",
    };

    expect(decodeCursor(encodeCursor(payload))).toEqual(payload);
  });

  it("decodes a quiz history cursor with a numeric UTC offset", () => {
    const payload = {
      startedAt: "2026-12-14T10:00:00.000+00:00",
      id: "55555555-5555-4555-8555-555555555555",
    };

    expect(decodeCursor(encodeCursor(payload))).toEqual(payload);
  });

  it("rejects malformed or tampered cursors", () => {
    expect(decodeCursor("not-a-cursor")).toBeNull();
    expect(decodeCursor(encodeCursor({ startedAt: "invalid", id: "invalid" }))).toBeNull();
  });
});
