# MedQuiz AI

MedQuiz AI is a Next.js App Router platform that turns medical course materials
into topic-based study quizzes. It supports document ingestion, OCR and visual
analysis, review-gated chunk sets, AI quiz generation, exam sessions, flashcards,
results, analytics, subject organization, and account settings.

The application uses Supabase for authentication, PostgreSQL data, storage, and
server-side database functions. AI generation and vision requests use a
Groq-compatible OpenAI-style API. A separate local Python worker handles PDF
rendering and Tesseract OCR.

## Main capabilities

- User authentication, password recovery, onboarding, privacy controls, and
  permanent account deletion.
- Subject and topic libraries with public or workspace-owned subject structures.
- PDF, DOCX, PPTX, and text material ingestion with durable retryable jobs.
- Selectable-text extraction, OCR fallback, PDF visual analysis, page review,
  correction, and approval.
- Staged and active material chunk sets that protect prior quiz sources.
- AI-generated multiple-choice and situational/multi-select questions.
- Quiz generation, timed exam sessions, flashcards, answer review, history,
  analytics, and results.
- Admin report review and subject-library administration.

## Technology stack

- Next.js App Router and React 19
- TypeScript
- Tailwind CSS and Radix UI
- Supabase (SSR, Auth, PostgreSQL, Storage, and migrations)
- Groq-compatible AI APIs
- PDFium/Tesseract local OCR worker
- Vitest and Playwright

## Repository layout

- `src/app/` - route entry points and layouts for marketing, auth, app, focus,
  protected, and API routes.
- `src/features/` - feature-owned UI and application logic for auth, materials,
  subjects, quiz generation, exams, results, analytics, settings, and other
  product areas.
- `src/server/` - server-side Supabase, AI, OCR, and job integrations.
- `src/shared/` - reusable UI, hooks, utilities, configuration, and types.
- `src/api/ocr/` - OCR HTTP integration used by the application server.
- `ocr_worker/` - local PDFium/Tesseract OCR and rendering worker.
- `supabase/migrations/` - database schema and RPC migrations.
- `supabase/tests/` - SQL RLS, ingestion, approval, and workspace tests.
- `e2e/` - Playwright smoke tests.
- `docs/` - implementation and runtime-validation documentation.

Feature-to-feature imports must use the target feature's public `index.ts`
entry point.

## Prerequisites

- Node.js 20 or newer
- npm
- A Supabase project
- A Groq or Groq-compatible API key for AI-backed features
- Python 3.13, PDFium support, and Tesseract OCR for local PDF OCR/visual
  ingestion
- Docker or Podman only when running the full local Supabase stack

## Environment setup

Copy the example environment file:

```powershell
Copy-Item .env.example .env.local
```

Set the following values in `.env.local`:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase browser/publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key for permanent account deletion |
| `AI_API_KEY` | Server-only Groq-compatible API key |
| `AI_BASE_URL` | OpenAI-compatible API base URL |
| `AI_MODEL` | Quiz-generation model |
| `AI_OUTLINE_MODEL` | Topic-outline model |
| `AI_VISION_MODEL` | PDF visual-analysis model |
| `OCR_WORKER_URL` | Local or remote OCR worker URL |
| `OCR_WORKER_TOKEN` | Bearer token for non-loopback or protected workers |

Never expose `SUPABASE_SERVICE_ROLE_KEY`, `AI_API_KEY`, or
`OCR_WORKER_TOKEN` to client-side code.

## Install and run

Install the web dependencies:

```powershell
npm install
```

Start the Next.js development server:

```powershell
npm run dev
```

Open `http://localhost:3000`.

To stop a running local Supabase stack:

```powershell
npm run supabase:stop
```

## Local OCR worker

The OCR worker is optional unless you need OCR fallback or visual analysis for
PDF materials.

Create the Python environment and install dependencies:

```powershell
py -3.13 -m venv ocr_worker\.venv
ocr_worker\.venv\Scripts\python.exe -m pip install -r ocr_worker\requirements.txt
```

Install Tesseract OCR with English language data. The worker detects a
per-user Windows Tesseract installation or `PATH` entry. Set `TESSERACT_CMD`
when Tesseract is installed elsewhere.

Start the worker:

```powershell
ocr_worker\.venv\Scripts\python.exe -m ocr_worker
```

It listens on `127.0.0.1:8765` by default. Configure the matching
`OCR_WORKER_URL` in `.env.local`. See [ocr_worker/README.md](ocr_worker/README.md)
for worker behavior, security, and test instructions.

## Supabase

For a local Docker-based Supabase stack:

```powershell
npm run supabase:start
npm run supabase:db:reset
```

To check migrations already applied by a local or linked project:

```powershell
npm run supabase:migration:list
```

Database migrations are in `supabase/migrations/`; SQL tests are in
`supabase/tests/`. Review the material-ingestion migration and rollback notes
before applying ingestion changes to another environment:

- [docs/material-ingestion-foundation.md](docs/material-ingestion-foundation.md)
- [docs/runtime-validation-report.md](docs/runtime-validation-report.md)

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Create a production build |
| `npm start` | Start the production server |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run the TypeScript compiler without emitting files |
| `npm test` | Run Vitest unit tests |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run test:e2e` | Run Playwright browser tests |
| `npm run format` | Format the repository with Prettier |
| `npm run format:check` | Check repository formatting |

OCR worker tests:

```powershell
ocr_worker\.venv\Scripts\python.exe -m unittest discover -s ocr_worker\tests
```

## Validation

A focused validation pass should cover:

1. `npm run lint`
2. `npm run typecheck`
3. `npm test`
4. `npm run build`
5. `npm run test:e2e`

The Playwright configuration expects the application to be reachable at
`http://127.0.0.1:3000` unless `PLAYWRIGHT_BASE_URL` is set. The existing smoke
suite covers public marketing and login routes.

The repository's latest runtime-validation report records unit and disposable
PostgreSQL checks, but also notes that Docker and an authenticated
application-plus-Supabase browser flow were unavailable in that environment.
