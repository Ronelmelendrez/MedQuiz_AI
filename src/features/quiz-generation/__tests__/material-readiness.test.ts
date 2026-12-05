import { describe, expect, it } from "vitest";
import {
  isMaterialGenerationReady,
  type ChunkSetGenerationReadiness,
  type MaterialGenerationReadiness,
} from "../services/material-readiness";

const material: MaterialGenerationReadiness = {
  id: "material-1",
  status: "ready",
  review_status: "approved",
  active_chunk_set_id: "set-1",
};

const activeSet: ChunkSetGenerationReadiness = {
  id: "set-1",
  material_id: "material-1",
  status: "active",
};

describe("material generation readiness", () => {
  it("allows generation only for ready, approved material with its active set", () => {
    expect(isMaterialGenerationReady(material, activeSet)).toBe(true);
  });

  it.each([
    ["ingestion incomplete", { ...material, status: "parsing" }],
    ["review pending", { ...material, review_status: "pending" }],
    ["no active set", { ...material, active_chunk_set_id: null }],
  ])("rejects material when %s", (_condition, unreadyMaterial) => {
    expect(isMaterialGenerationReady(unreadyMaterial, activeSet)).toBe(false);
  });

  it.each([
    ["the set is obsolete", { ...activeSet, status: "obsolete" }],
    ["the set belongs to another material", { ...activeSet, material_id: "other" }],
    ["the active set pointer differs", { ...activeSet, id: "other-set" }],
  ])("rejects a chunk set when %s", (_condition, unreadySet) => {
    expect(isMaterialGenerationReady(material, unreadySet)).toBe(false);
  });
});
