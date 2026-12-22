# Material ingestion foundation

The ingestion foundation and generation approval boundary are implemented
locally. Durable text extraction, OCR, and Groq visual analysis are implemented
locally. No migration is applied to production.

## Schema and invariants

- `materials.status` remains the ingestion/availability lifecycle used by the
  current application. `materials.review_status` is separate and defaults to
  `pending`; a material is approved only when an authenticated database
  activation function commits a complete, reviewed chunk set.
- `material_ingestion_jobs` records durable processing state, idempotency keys,
  retries, leases, errors, source hashes, and fencing tokens. A material-level
  fencing counter allows only its current ingestion attempt to persist results.
- `material_pages` stores source positions, immutable completed extraction
  text and metadata, separately editable corrected text, extraction confidence,
  separate visual-analysis status, description, provider, model, and version,
  and page review state. Confidence is normalized to the inclusive range 0–1.
  The current text parsers do not provide calibrated confidence, so their
  confidence values remain null rather than implying certainty; Tesseract OCR
  results provide a normalized score.
  PDF pages use `pdf_text` or `ocr`; DOCX/PPTX extraction can continue through
  `docx_text` and `pptx_text`.
- `material_chunk_sets` separates staged, active, and obsolete index versions.
  `material_chunks` retains the existing section, page, order, and content
  columns, with new references to its set and page. Existing chunk IDs and
  records are retained.
- The old `(material_id, chunk_index)` uniqueness rule is replaced with
  set-scoped uniqueness. Legacy rows without a set retain their own unique
  index. A compatibility trigger associates old-style inserts with the active
  set when one exists.
- Section reassignment now applies only to the material's active chunk set, so
  changing an outline cannot rewrite obsolete source versions.
- `activate_material_chunk_set` checks ownership, completed ingestion, page
  approvals, source-page references, contiguous chunk indexes, and section
  references. It changes the active set, obsoletes the prior set, and updates
  material approval in one PostgreSQL transaction. Any validation failure
  rolls the entire activation back.
- `set_material_review_status` can move a material to `pending` or
  `needs_correction`; only chunk-set activation can mark it `approved`.
- RLS scopes ingestion jobs, pages, and chunk sets to the material owner.
  Original extraction text and metadata become immutable after extraction
  completes. Review state and active-set changes cannot be updated directly
  through the `materials` table.
- `insert_generation_questions_if_sources_approved` locks the generation job,
  each owned material, and its expected chunk set before inserting questions.
  It rejects changed approval or active-set state and validates every cited
  chunk against that snapshot in the same transaction. The material review
  update and chunk-set activation paths use the same material-row lock.
- Editing corrected page text or page review state takes the material-row lock
  and invalidates material approval. Direct authenticated inserts into
  `questions` are revoked so question insertion uses the atomic RPC.
- Page edits only invalidate approval when the edited page belongs to the
  currently active chunk set. A staged replacement can therefore be reviewed
  without making the existing approved set unavailable.
  Changing corrected text resets that page to pending review before it can be
  approved again.

## Durable ingestion orchestration

- Upload preparation atomically creates the material and a queued ingestion job.
  The request UUID is stable across retries, so a repeated preparation request
  returns the same material, job, and storage path. The job exists before the
  browser uploads, allowing extraction to resume if the browser closes after
  storage upload succeeds.
- The server action claims the job using a database lease. Claims serialize on
  the material row, block a second live job for that material, and increment
  both the material fence and the job's fencing token. An expired attempt can
  be reclaimed; writes from its old token are rejected.
- The coordinator downloads the stored file, verifies its recorded byte size,
  hashes it with SHA-256, checks that hash on every staged batch, then
  re-downloads and verifies the source again before completion. Retries cannot
  silently switch to a different file, and a deleted/replaced source fails the
  current attempt.
- Extracted pages and their chunks are written in bounded batches through a
  fenced database RPC. Retrying an expired attempt clears only that job's
  staging set and pages before replaying extraction. The existing active set,
  its chunks, material approval, and historical quiz sources are unchanged.
- Completion validates that all source positions and a contiguous non-empty
  chunk set were staged. It marks the job completed and the material's text
  ingestion ready, but leaves the new chunk set staged and the material review
  status pending. A generation request still requires an approved active set.
- The old ready/failed status mutation path is no longer used for processing.
  Upload failure and extraction failure are recorded by owner-checked RPCs.
  A user can resume an uploaded or interrupted job from the material outline
  screen without uploading the file again.
- Blank selectable-text pages are recorded as `missing`, not silently treated
  as complete. Since OCR is deferred, any material with such a page cannot yet
  be approved by the existing activation function.
- Reprocessing a material with a currently active set only writes to a new
  staging set. Automatic outline persistence is skipped for that case so the
  active set's section metadata and confirmed outline remain intact.

Migration `202612040006_material_ingestion_orchestration.sql` adds the upload
request map, material/job fencing fields, and owner-checked RPCs for job
creation, claiming, lease renewal, batch persistence, completion, and failure.
It revokes direct authenticated writes to ingestion jobs, pages, chunk sets,
and chunks so application code must use the fenced persistence boundary.

## Existing-material backfill

Every existing `ready` material is set to `review_status = 'pending'`; no old
outline confirmation is treated as page-text approval. The migration creates a
completed `legacy_backfill` job with `requires_reprocessing = true`, plus
placeholder page records for known page positions. These records have
`extraction_status = 'missing'`, no original text, and pending review, making
the missing source review data explicit. The old chunks are assigned to a
legacy active chunk set without changing their IDs or content.

The original stored file remains the source for reprocessing. Existing quiz
questions, answers, scores, and attempts are not read or modified by this
migration. Existing non-ready materials remain unapproved and are not made
generation-ready by the backfill.

## Material ingestion and visual analysis

## Pasted-text materials

Migration `202612220001_pasted_text_materials.sql` adds the `text` source type,
a nullable storage path, private `raw_text`, and a SHA-256 source digest.
Existing rows default to `source_type = 'file'`. Text saves create the same
durable ingestion job and use the existing lease, fenced page/chunk staging,
outline, page approval, and active-chunk-set flow. Text is split into virtual
sections of about 10,000 characters; its stored source page is null, and
citations use the material title plus the outline section when available.

The paste form rejects empty text and inputs over 100,000 characters. The
database serializes saves per user and caps saves at five in 24 hours and total
stored pasted text at 500,000 characters. SHA-256 duplicates are shown as a
warning that the user may override. The `paste_text_materials` row in
`app_feature_flags` is the runtime kill switch; set its `enabled` value to
false to hide the tab and reject new saves/processing without an application
deployment. Delete actions remove the stored text, staged and active chunks,
and redact questions derived from the deleted source.

The existing application does not currently calculate or use vector
embeddings during file ingestion or quiz retrieval. Text ingestion therefore
uses the same chunk index and generation retrieval behavior as file materials;
it does not introduce a text-only embedding path.

### Ingestion job

`queued -> processing -> completed | failed | cancelled`

Retries reuse the same idempotency key and increment `attempt_count`. A lease
and heartbeat allow the Next.js coordinator to reclaim jobs after worker
timeouts. A new job is required when the source file changes; completed page
source data is never overwritten.

### Page review

Extraction creates pending page records. A user may correct
`corrected_text` without changing `original_text`. Visual descriptions are
stored separately from extracted text and included in quiz chunks. The page
reader shows the description and its provider/model. Visual-analysis pages
remain pending until the user reviews and approves them. Pages with failed or
pending visual analysis cannot be approved, and failed or missing text pages
cannot be approved. The material remains unapproved until all pages for the
job are completed and approved and its staged chunk set is activated.

### Worker boundary

The Next.js server owns authorization, job creation and leasing, private file
access, database persistence, retries, review, chunk staging, and activation.
The local PDFium/Tesseract worker has no Supabase credentials, direct storage
access, or database write capability.

The application extracts selectable PDF text with `pdf-parse`, asks the worker
to OCR only pages with fewer than 80 meaningful selectable characters, and
asks it to identify pages containing image, shading, or sufficiently complex
vector objects. Only candidate page images are rendered, in batches of at most
three, at a bounded resolution and size. Groq Vision analyzes up to three
single-page requests concurrently to reduce latency while controlling token
use, and retries rate-limited requests using Groq's suggested delay. Groq Vision (`AI_VISION_MODEL`,
default `qwen/qwen3.8-27b`) receives these rendered images as inline image data;
the original PDF and private storage URL are not sent to Groq. Groq is asked to
describe only meaningful educational visuals and not infer unreadable labels.
The worker performs Tesseract OCR on up to four rendered pages concurrently.

`POST /process` accepts the PDF and `X-OCR-Pages` JSON header, and returns
Tesseract results plus visual candidate page numbers. `POST /render` accepts
the PDF and `X-Visual-Pages` JSON header with no more than three pages, and
returns bounded JPEG page images as base64. Both endpoints require the worker
bearer token when hosted off loopback. The Next.js server validates each
response against the requested page set before it persists anything.

Visual-analysis status and the original Groq description are stored separately
from extracted/corrected page text with provider, model, and processing version
metadata. The generated chunk content combines the effective page text with
the visual description; original extracted text remains unchanged. Groq
success never approves a page automatically. Quiz generation continues to
retrieve only from an approved active chunk set and to validate source chunk
citations before its atomic insert.

Quiz questions use `AI_MODEL` (default `openai/gpt-oss-120b`); topic outlines
use the faster `AI_OUTLINE_MODEL` (default `openai/gpt-oss-20b`) at the same
Groq-compatible base URL. Keep `AI_API_KEY`, `AI_MODEL`, `AI_OUTLINE_MODEL`,
and `AI_VISION_MODEL` server-side.

## Migration and rollback plan

1. Review migrations 004, 005, and 006 together and confirm a database
   backup/restore point.
2. Deploy the application-side approval gate and active-set retrieval support
   together with the schema before allowing new ingestion jobs. A schema-only
   deployment does not protect generation paths in the old application.
3. Apply only the feature migration after resolving the repository's migration
   history deliberately. Do not run a blanket migration push that also applies
   the unrelated pending Histology and admin-report migrations.
4. Verify row counts, owners, active legacy sets, pending review states, and
   unchanged chunk/question/attempt counts before enabling worker and Groq
   visual analysis.
5. After a successful activation, keep the prior chunk set marked obsolete for
   historical source references; do not delete page, job, or chunk-set records
   as routine cleanup.

Before any new ingestion or review data is written, rollback can remove the
new functions, triggers, and policies; null `material_chunks.chunk_set_id` and
`material_page_id`; drop the new indexes and foreign keys; restore the prior
unique index after confirming no duplicate `(material_id, chunk_index)` values
remain; then remove the new columns and tables. Once new jobs, corrections, or
chunk sets exist, rollback is forward-only: pause processing, preserve the new
tables and records, and deploy a compatible application rollback or a forward
repair. Do not drop user review data or obsolete chunks as part of rollback.
Historical quiz tables are outside the migration and must remain unchanged.

## Verification before deployment

- Apply migrations through `202612050002_material_visual_analysis.sql` to a
  disposable local Supabase database and run the
  database lint and RLS tests.
- Test unauthorized cross-user reads/writes, immutable completed source text,
  rejection of incomplete/unreviewed pages, rejection of invalid page or
  section references, and contiguous chunk-index validation.
- Force an activation error after the old set is selected and verify the
  transaction leaves the prior active set and its chunks unchanged.
- Race the atomic question-insert RPC against review invalidation and chunk-set
  activation; verify the material-row lock serializes the operations and that
  stale snapshots insert no questions.
- Race two ingestion jobs for one material; verify only one live lease is
  claimable and that a reclaimed attempt fences all earlier writes.
- Retry a job after staged writes and verify the staging set is rebuilt
  idempotently while the prior active set remains unchanged.
- Verify wrong-owner jobs/materials, unapproved material, stale chunk sets, and
  invalid source chunk IDs return structured errors without partial inserts.
- Compare pre/post counts for existing chunks, questions, answers, and exam
  sessions; verify every old ready material remains pending review.
