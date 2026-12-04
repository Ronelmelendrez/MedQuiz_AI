# Material ingestion foundation

The ingestion foundation and generation approval boundary are implemented
locally. Durable text-extraction orchestration is also implemented locally.
No OCR worker is started, and no migration is applied to production.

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
  and page review state. Confidence is normalized to the inclusive range 0–1.
  The current text parsers do not provide calibrated confidence, so their
  confidence values remain null rather than implying certainty; OCR results
  will provide a score.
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

## State and worker contract for the next implementation phase

### Ingestion job

`queued -> processing -> completed | failed | cancelled`

Retries reuse the same idempotency key and increment `attempt_count`. A lease
and heartbeat allow the Next.js coordinator to reclaim jobs after worker
timeouts. A new job is required when the source file changes; completed page
source data is never overwritten.

### Page review

Extraction creates pending page records. A user may correct
`corrected_text` without changing `original_text`. Pages can move from
`pending` to `needs_correction` and then to `approved`; failed or missing pages
cannot be approved. The material remains unapproved until all pages for the
job are completed and approved and its staged chunk set is activated.

### Worker boundary

The Next.js server owns authorization, job creation and leasing, file access,
database persistence, retries, review, chunk staging, and activation. It sends
the worker a job identifier and rendered page batches; the worker has no
Supabase credentials, direct storage access, or database write capability.

The application continues using `pdf-parse` for selectable text and uses
PDF.js (or a compatible renderer) to inspect and render only pages requiring
OCR. Rendered page images, not database credentials or direct storage access,
are sent to the worker.

The worker returns a versioned result containing:

- job identifier and worker-contract version;
- one result per source position, with optional PDF page number;
- OCR text and normalized confidence in `[0, 1]` for each requested page.
  Direct `pdf_text` results remain owned by the Next.js extraction pipeline;
- a page-level outcome and a bounded error code/message for failures.

The deployment-independent transport is a service-authenticated
`POST /v1/ocr/pages` multipart request. A JSON manifest carries the contract
version, ingestion job ID, batch ID, and per-page page number, idempotency key,
and part name:

```json
{
  "contractVersion": 1,
  "ingestionJobId": "job-uuid",
  "batchId": "batch-uuid",
  "pages": [
    {
      "pageNumber": 3,
      "idempotencyKey": "job-uuid:page:3",
      "partName": "page-3"
    }
  ]
}
```

Each rendered image is a separate `image/png` part. The worker returns a JSON
result with the same job/batch IDs and one outcome per requested page.
Successful outcomes contain OCR text and normalized confidence; failed
outcomes contain a bounded error code/message. Retries use stable per-page
idempotency keys so an interrupted batch can be retried without duplicating
database rows.

The coordinator validates the response against the job and expected pages
before persisting it. The worker only receives rendered page images and has no
Supabase credentials, storage URL, or user authorization responsibility. Local
development may run PaddleOCR on the developer machine; production can later
run the same protocol in a dedicated service or container.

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
   unchanged chunk/question/attempt counts before enabling the OCR worker.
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

- Apply the migration to a disposable local Supabase database and run the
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
