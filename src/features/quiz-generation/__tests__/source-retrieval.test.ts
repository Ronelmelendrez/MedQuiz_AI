import { describe, expect, it } from "vitest";
import type { OutlineItem } from "@/features/materials";
import {
  filterChunksToActiveSets,
  filterChunksToSourceScope,
} from "../services/source-retrieval";

const materialId = "6aaaf7b5-bd0c-4a21-bb6a-fb9afcceec0e";

const chunks = [
  {
    id: "chunk-1",
    material_id: materialId,
    page: 1,
    chunk_index: 0,
    content: "Chapter 1: Cardiac Cycle\nThe first section explains systole.",
  },
  {
    id: "chunk-2",
    material_id: materialId,
    page: 2,
    chunk_index: 1,
    content: "Diastole follows ventricular contraction.",
  },
  {
    id: "chunk-3",
    material_id: materialId,
    page: 3,
    chunk_index: 2,
    content: "Chapter 2: Cardiac Output\nThis section explains stroke volume.",
  },
  {
    id: "other-material",
    material_id: "86a71ea8-d754-4f2c-aaae-a2a8e8f19272",
    page: 1,
    chunk_index: 0,
    content: "Unrelated source document content.",
  },
];

const outlineItems: OutlineItem[] = [
  {
    title: "Cardiac Cycle",
    startPage: null,
    endPage: null,
    selected: true,
  },
  {
    title: "Cardiac Output",
    startPage: null,
    endPage: null,
    selected: true,
  },
];

describe("source-scoped chunk retrieval", () => {
  it("uses only chunks belonging to the active set for each material", () => {
    const versionedChunks = [
      { ...chunks[0], chunk_set_id: "active-set" },
      { ...chunks[1], chunk_set_id: "obsolete-set" },
      { ...chunks[3], chunk_set_id: "other-active-set" },
    ];

    const result = filterChunksToActiveSets(
      versionedChunks,
      new Map([
        [materialId, "active-set"],
        ["86a71ea8-d754-4f2c-aaae-a2a8e8f19272", "current-other-set"],
      ]),
    );

    expect(result.map((chunk) => chunk.id)).toEqual(["chunk-1"]);
  });

  it("uses only the selected document by default", () => {
    const result = filterChunksToSourceScope(
      chunks,
      [
        {
          materialId,
          title: "Entire document",
          scope: "document",
          sectionId: null,
          sectionIndex: null,
          pageRangeStart: null,
          pageRangeEnd: null,
        },
      ],
      new Map(),
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.chunks.map((chunk) => chunk.id)).toEqual([
        "chunk-1",
        "chunk-2",
        "chunk-3",
      ]);
    }
  });

  it("limits a selected section to its heading and following section boundary", () => {
    const result = filterChunksToSourceScope(
      chunks,
      [
        {
          materialId,
          title: "Cardiac Cycle",
          scope: "section",
          sectionId: null,
          sectionIndex: 0,
          pageRangeStart: null,
          pageRangeEnd: null,
        },
      ],
      new Map([[materialId, outlineItems]]),
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.chunks.map((chunk) => chunk.id)).toEqual([
        "chunk-1",
        "chunk-2",
      ]);
    }
  });

  it("combines a section with an inclusive page range", () => {
    const result = filterChunksToSourceScope(
      chunks,
      [
        {
          materialId,
          title: "Cardiac Cycle",
          scope: "section",
          sectionId: null,
          sectionIndex: 0,
          pageRangeStart: 2,
          pageRangeEnd: 2,
        },
      ],
      new Map([[materialId, outlineItems]]),
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.chunks.map((chunk) => chunk.id)).toEqual(["chunk-2"]);
    }
  });

  it("retrieves a section by its stable id when chunk metadata is available", () => {
    const sectionChunks = chunks.map((chunk, index) => ({
      ...chunk,
      section_id:
        index < 3
          ? "c78e0d4b-1605-4db4-bf98-b2708e3f3c24"
          : "d05745b4-1961-4fdb-ae55-2e98f0c5f6b8",
    }));
    const identifiedOutlines: OutlineItem[] = [
      {
        id: "c78e0d4b-1605-4db4-bf98-b2708e3f3c24",
        title: "Cardiac Cycle",
        startPage: 1,
        endPage: 2,
        selected: true,
      },
      {
        id: "d05745b4-1961-4fdb-ae55-2e98f0c5f6b8",
        title: "Cardiac Output",
        startPage: 3,
        endPage: 3,
        selected: true,
      },
    ];
    const result = filterChunksToSourceScope(
      sectionChunks,
      [
        {
          materialId,
          title: "Cardiac Cycle",
          scope: "section",
          sectionId: "c78e0d4b-1605-4db4-bf98-b2708e3f3c24",
          sectionIndex: 0,
          pageRangeStart: null,
          pageRangeEnd: null,
        },
      ],
      new Map([[materialId, identifiedOutlines]]),
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.chunks.map((chunk) => chunk.id)).toEqual([
        "chunk-1",
        "chunk-2",
      ]);
    }
  });

  it("filters an entire document to the requested page range", () => {
    const result = filterChunksToSourceScope(
      chunks,
      [
        {
          materialId,
          title: "Entire document",
          scope: "document",
          sectionId: null,
          sectionIndex: null,
          pageRangeStart: 2,
          pageRangeEnd: 3,
        },
      ],
      new Map(),
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.chunks.map((chunk) => chunk.id)).toEqual([
        "chunk-2",
        "chunk-3",
      ]);
    }
  });

  it("returns an explicit error when a selected section has no matching chunks", () => {
    const result = filterChunksToSourceScope(
      chunks,
      [
        {
          materialId,
          title: "Missing chapter",
          scope: "section",
          sectionId: null,
          sectionIndex: 0,
          pageRangeStart: null,
          pageRangeEnd: null,
        },
      ],
      new Map([[materialId, outlineItems]]),
    );

    expect(result).toMatchObject({
      ok: false,
      error: expect.stringContaining("No extracted text matched"),
    });
  });
});
