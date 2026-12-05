export type MaterialGenerationReadiness = {
  id: string;
  status: string;
  review_status: string;
  active_chunk_set_id: string | null;
};

export type ChunkSetGenerationReadiness = {
  id: string;
  material_id: string;
  status: string;
};

export function isMaterialGenerationReady(
  material: MaterialGenerationReadiness,
  activeChunkSet: ChunkSetGenerationReadiness | undefined,
) {
  return (
    material.status === "ready" &&
    material.review_status === "approved" &&
    material.active_chunk_set_id !== null &&
    activeChunkSet?.id === material.active_chunk_set_id &&
    activeChunkSet.material_id === material.id &&
    activeChunkSet.status === "active"
  );
}
