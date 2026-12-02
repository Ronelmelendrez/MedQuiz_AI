alter table public.questions
  add column if not exists source_document text,
  add column if not exists source_page integer;

create index if not exists questions_source_page_idx
  on public.questions(source_page);
