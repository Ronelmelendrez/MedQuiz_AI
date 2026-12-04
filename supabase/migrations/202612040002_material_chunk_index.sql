alter table public.material_chunks
  add column if not exists chunk_index integer;

with ranked_chunks as (
  select
    id,
    row_number() over (
      partition by material_id
      order by created_at, id
    ) - 1 as chunk_index
  from public.material_chunks
  where chunk_index is null
)
update public.material_chunks chunk
set chunk_index = ranked_chunks.chunk_index
from ranked_chunks
where chunk.id = ranked_chunks.id;

alter table public.material_chunks
  alter column chunk_index set not null;

create unique index if not exists material_chunks_material_chunk_index_uq
  on public.material_chunks (material_id, chunk_index);
