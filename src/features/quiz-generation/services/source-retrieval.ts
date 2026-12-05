import type { OutlineItem } from "@/features/materials";
import type { QuizConfigForm } from "../schemas/quiz-config";

export type SourceChunk = {
  id: string;
  material_id: string;
  chunk_set_id?: string | null;
  page: number | null;
  chunk_index: number;
  section_id?: string | null;
  content: string;
};

type SourceSection = QuizConfigForm["sourceSections"][number];

export function filterChunksToActiveSets(
  chunks: SourceChunk[],
  activeChunkSetIds: ReadonlyMap<string, string>,
) {
  return chunks.filter(
    (chunk) =>
      chunk.chunk_set_id !== null &&
      chunk.chunk_set_id !== undefined &&
      activeChunkSetIds.get(chunk.material_id) === chunk.chunk_set_id,
  );
}

function normalizeText(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function findHeadingChunkIndex(chunks: SourceChunk[], title: string) {
  const normalizedTitle = normalizeText(title);
  if (!normalizedTitle) return -1;

  return chunks.findIndex((chunk) =>
    chunk.content.split(/\r?\n/).some((line) => {
      const normalizedLine = normalizeText(line);
      return (
        normalizedLine === normalizedTitle ||
        normalizedLine.includes(normalizedTitle)
      );
    }),
  );
}

function filterPageRange(
  chunks: SourceChunk[],
  startPage: number | null,
  endPage: number | null,
) {
  if (startPage === null && endPage === null) return chunks;
  return chunks.filter(
    (chunk) =>
      chunk.page !== null &&
      (startPage === null || chunk.page >= startPage) &&
      (endPage === null || chunk.page <= endPage),
  );
}

function chunksForSection(
  chunks: SourceChunk[],
  scope: SourceSection,
  outlineItems: OutlineItem[],
) {
  const sectionIndex = outlineItems.findIndex(
    (item, index) =>
      item.selected &&
      (scope.sectionIndex === null
        ? scope.sectionId
          ? item.id === scope.sectionId && item.title === scope.title
          : item.title === scope.title
        : (scope.sectionId
            ? item.id === scope.sectionId
            : index === scope.sectionIndex) && item.title === scope.title),
  );
  if (sectionIndex < 0) return [];

  const section = outlineItems[sectionIndex];
  if (scope.sectionId) {
    const sectionChunks = chunks.filter(
      (chunk) => chunk.section_id === scope.sectionId,
    );
    if (sectionChunks.length > 0) {
      return sectionChunks.filter(
        (chunk) =>
          (section.startPage === null ||
            (chunk.page !== null && chunk.page >= section.startPage)) &&
          (section.endPage === null ||
            (chunk.page !== null && chunk.page <= section.endPage)),
      );
    }
  }

  if (section.startPage !== null && section.endPage !== null) {
    return chunks.filter(
      (chunk) =>
        chunk.page !== null &&
        chunk.page >= section.startPage! &&
        chunk.page <= section.endPage!,
    );
  }

  const startIndex = findHeadingChunkIndex(chunks, section.title);
  if (startIndex < 0) return [];

  const nextSectionIndex = outlineItems
    .slice(sectionIndex + 1)
    .map((item) => findHeadingChunkIndex(chunks, item.title))
    .filter((index) => index > startIndex)
    .sort((left, right) => left - right)[0];

  return chunks.slice(startIndex, nextSectionIndex);
}

export function filterChunksToSourceScope(
  inputChunks: SourceChunk[],
  scopes: SourceSection[],
  outlines: Map<string, OutlineItem[]>,
): { ok: true; chunks: SourceChunk[] } | { ok: false; error: string } {
  if (scopes.length === 0) {
    return { ok: false, error: "Select a study material before generating." };
  }

  const selectedChunks = new Map<string, SourceChunk>();
  const orderedChunks = [...inputChunks].sort(
    (left, right) =>
      left.material_id.localeCompare(right.material_id) ||
      left.chunk_index - right.chunk_index,
  );

  for (const scope of scopes) {
    const materialChunks = orderedChunks.filter(
      (chunk) => chunk.material_id === scope.materialId,
    );
    const candidates =
      scope.scope === "document"
        ? materialChunks
        : chunksForSection(
            materialChunks,
            scope,
            outlines.get(scope.materialId) ?? [],
          );
    const inPageRange = filterPageRange(
      candidates,
      scope.pageRangeStart,
      scope.pageRangeEnd,
    );

    if (inPageRange.length === 0) {
      return {
        ok: false,
        error:
          scope.scope === "section"
            ? `No extracted text matched "${scope.title}". Choose the entire document or update the section page range.`
            : "No extracted text matched the selected material and page range.",
      };
    }

    for (const chunk of inPageRange) selectedChunks.set(chunk.id, chunk);
  }

  return { ok: true, chunks: [...selectedChunks.values()] };
}
