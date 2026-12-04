alter table public.material_chunks
  add column if not exists section_id uuid;

create index if not exists material_chunks_material_section_idx
  on public.material_chunks (material_id, section_id)
  where section_id is not null;

update public.material_outlines as outline
set items = (
  select coalesce(
    jsonb_agg(
      case
        when jsonb_typeof(item.value -> 'id') = 'string'
          and (item.value ->> 'id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          then item.value
        else item.value || jsonb_build_object('id', gen_random_uuid())
      end
      order by item.ordinality
    ),
    '[]'::jsonb
  )
  from jsonb_array_elements(outline.items) with ordinality as item(value, ordinality)
)
where jsonb_typeof(outline.items) = 'array';

create or replace function public.update_material_chunk_sections(
  p_material_id uuid,
  p_assignments jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null or not exists (
    select 1
    from public.materials
    where id = p_material_id
      and user_id = auth.uid()
  ) then
    raise exception 'Material not found or access denied.';
  end if;

  if jsonb_typeof(p_assignments) is distinct from 'array' then
    raise exception 'Section assignments must be a JSON array.';
  end if;

  update public.material_chunks
  set section_id = null
  where material_id = p_material_id;

  update public.material_chunks as chunk
  set section_id = assignment.section_id
  from jsonb_to_recordset(p_assignments)
    as assignment(id uuid, section_id uuid)
  where chunk.id = assignment.id
    and chunk.material_id = p_material_id;
end;
$function$;

revoke all on function public.update_material_chunk_sections(uuid, jsonb)
  from public;
grant execute on function public.update_material_chunk_sections(uuid, jsonb)
  to authenticated;
