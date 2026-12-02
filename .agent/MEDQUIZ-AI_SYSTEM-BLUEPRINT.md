# MedQuiz AI — Product & Engineering Blueprint

Dec 2, 2026

MedQuiz AI is a medical exam-prep platform that turns a student's own lecture files into board-style practice questions, built on Next.js, Tailwind and Supabase with a feature-folder architecture.

## 1. Product Requirements (PRD)

**Problem.** Medical students study from dense lecture PDFs and slides, but generic quiz tools produce shallow, recall-only questions that ignore their course and the way boards actually test. **Solution.** Upload lecture material, configure an exam, and get questions grounded in that material, each traceable to a source page.

### Users and goals

| User | Core job | Success looks like |
| --- | --- | --- |
| Pre-clinical student (years 1-2) | Turn weekly lectures into practice before exams | A 20-question quiz ready in under 90 seconds |
| Clinical student (years 3-4) | Drill vignette-style single-best-answer items | Board-style sessions with plausible distractors |
| Review-heavy student | Find and fix weak topics | Clear weak-topic list after each attempt |

### Scope by phase

| Phase | Included |
| --- | --- |
| MVP | Auth, subject library, PDF/DOCX/PPTX upload, topic extraction, AI MCQ generator, clinical vignettes, detailed explanations, quiz history and results |
| Phase 2 | Flashcards, weak-topic identification, spaced repetition, board-style timed mode |
| Phase 3 | Image-based anatomy and histology questions, diagram labeling, AI study tutor |

**Out of scope for MVP:** official board question banks, multi-school admin, payments, native mobile apps.

### Functional requirements (MVP)

| ID | Requirement | Acceptance criteria |
| --- | --- | --- |
| F1 | Subject library | 12 predefined subjects seeded; students add custom topics |
| F2 | Material upload | PDF, DOCX, PPTX up to 50 MB; status shown: uploaded, parsing, ready, failed |
| F3 | Topic extraction | Each file yields a chapter/topic outline the student can edit and select from |
| F4 | Exam configuration | Subject, topic, difficulty, cognitive level, format, vignettes on/off, count (10/20/30/50/100), explanations on/off, source sections |
| F5 | Question generation | Five types: anatomy, mechanism, disease, pharmacology, clinical vignette |
| F6 | Source modes | Material-only mode forbids outside facts; Reference-assisted mode may add verified general knowledge and labels it |
| F7 | Per-question grounding | Every question stores source file, page and quoted passage reference |
| F8 | Explanations | Correct answer rationale plus a reason each distractor is wrong |
| F9 | Exam session | Answer, flag, navigate, optional timer, resume after refresh |
| F10 | Results and history | Score, per-topic breakdown, review of every item, retake missed questions |
| F11 | Validation status | Each question marked `unvalidated`, `auto-validated`, `reported` or `rejected` |

### Question record

Every generated question stores: stem, choices, correct answer, explanation, per-distractor explanations, subject, topic, difficulty, cognitive level, question type, source document and page, source mode, and validation status.

### Success metrics

| Metric | Target |
| --- | --- |
| Time from upload to first quiz | under 3 minutes for a 35-page file |
| Questions rated accurate by students | at least 90% |
| Questions flagged as wrong or off-source | under 5% |
| Students completing 2+ quizzes in week 1 | at least 40% |

### Risks

- **Medical inaccuracy.** Mitigate with grounding, a second-pass validator, a report button and visible source citations.
- **Copyright of uploaded files.** Files stay private per user; questions are never shared across accounts in MVP.
- **Positioning.** The product is a practice tool, not a claim to reproduce official board exams; show this in the UI.

## 2. Design system

**Direction: "Clinical editorial."** Calm, paper-like surfaces, one confident accent, dense but breathable layouts. It should feel like a well-made medical reference, not a chatbot skin. Tokens live in Tailwind config and CSS variables so light and dark themes share one source.

### Color tokens

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--bg` | #FAF9F6 | #0E1210 | Page background (warm off-white, deep green-black) |
| `--surface` | #FFFFFF | #151B18 | Cards, panels |
| `--surface-2` | #F2F0EA | #1C2420 | Inset areas, table headers |
| `--ink` | #14201B | #EAF0EC | Primary text |
| `--ink-muted` | #5B6862 | #92A19A | Secondary text |
| `--line` | #E3E0D6 | #27312C | Borders, dividers |
| `--accent` | #0F6B5C | #3FB59F | Primary actions, focus, selection |
| `--correct` | #2E7D4F | #5BC08A | Correct answers |
| `--incorrect` | #B3402F | #E5836F | Wrong answers |
| `--flag` | #B7791F | #E0A94B | Flagged, warning |

Rules: one accent only; semantic colors appear only for answer state; never use purple-to-blue gradients. All text pairs meet WCAG AA (4.5:1).

### Typography

| Role | Font | Size / line | Notes |
| --- | --- | --- | --- |
| Display and headings | Newsreader (serif) | 32/40, 24/32, 20/28 | Gives the editorial, textbook feel |
| UI and body | Inter | 14/22, 16/26 | Tight tracking on small caps labels |
| Question stem | Newsreader | 18/30 | Optimized for long vignettes; max 68 characters per line |
| Data and labels | JetBrains Mono | 12/16 | Scores, timers, IDs, page references |

### Spacing, shape and elevation

- 4 px base grid; steps 4, 8, 12, 16, 24, 32, 48, 64.
- Radius: 6 px controls, 10 px cards, 999 px chips. No heavy rounding.
- Elevation by 1 px borders first, soft shadow only on overlays (`0 8px 24px rgb(0 0 0 / 0.08)`).
- Content max-width 1120 px; reading column 720 px.

### Motion

- 120 ms for hover and press, 200 ms for panels, 320 ms for page-level transitions; easing `cubic-bezier(0.2, 0, 0, 1)`.
- Motion explains state change only (answer reveal, progress, upload stages). Respect `prefers-reduced-motion`.

### Core components

| Component | Variants and states |
| --- | --- |
| Button | primary, secondary, ghost, danger; loading, disabled |
| Chip / segmented control | single and multi select (difficulty, count, style) |
| Upload dropzone | idle, dragging, uploading, parsing, ready, failed |
| Source badge | file name + page, hover shows quoted passage |
| Question card | unanswered, selected, submitted correct, submitted wrong, flagged |
| Option row | default, hover, selected, correct, incorrect, struck-out |
| Progress and timer | linear progress, question palette, mono timer |
| Stat tile | value, delta, sparkline |
| Topic mastery bar | 5-level scale, never red-to-green rainbow |
| Empty / error state | illustration-free, one sentence and one action |

Build on shadcn/ui primitives (Radix) restyled to these tokens, so accessibility behavior comes free.

## 3. UI/UX: premium and anti-slop

The interface should feel designed for one job: studying under pressure. Every screen answers one question for the student, and nothing decorative competes with the content.

### Anti-slop rules

| Avoid (typical AI-app slop) | Do instead |
| --- | --- |
| Purple-blue gradient hero, glowing orbs | Warm off-white canvas, one teal accent, real content above the fold |
| Sparkle icons and "magic" labels on everything | Name the action: "Generate 20 questions" |
| Emoji headings, confetti, mascot | Quiet typographic feedback, a precise score line |
| Three identical rounded feature cards | Asymmetric layouts that follow the data: a table, a timeline, a palette |
| Fake testimonials and invented stats | Real product state and empty states with one clear next step |
| Chatbot bubble as the main UI | Structured forms and exam views; chat only in the Phase 3 tutor |
| Skeleton spinners that hide progress | Named stages: Uploading, Reading page 12 of 35, Writing questions |
| Generic stock font and 16 px everything | Serif stems, mono data, clear hierarchy with 3 sizes per screen |

### Experience principles

1. **Source always visible.** Every question and explanation shows file and page; trust is the product.
2. **Show the work.** Generation shows real stages and counts, never a fake loader.
3. **Exam mode is sacred.** Strip navigation, show only the stem, options, timer and palette.
4. **Review beats scoring.** Results lead with what to fix, not a vanity percentage.
5. **Keyboard first.** A-E selects, Enter submits, F flags, arrow keys navigate.
6. **Accessible by default.** AA contrast, visible focus rings, screen-reader labels, no color-only state.

### Key screens

| Screen | Layout | Key interactions |
| --- | --- | --- |
| Library | Left rail of 12 subjects; main area lists topics and files as a dense table with status | Drag-drop upload, rename topic, see parse status |
| Generate quiz | Two columns: configuration on the left, live "quiz brief" summary and source preview on the right | Segmented controls, source section picker, estimated time; primary button states the count |
| Generation progress | Single column with named stages and a running count of questions written and validated | Cancel, continue in background |
| Exam session | Centered 720 px reading column; right slim palette; top bar with timer and progress | Select, strike out options, flag, jump via palette, autosave |
| Review | Stem, your answer, correct answer, explanation, per-option rationale, source passage in a side panel | Report question, add to flashcards (Phase 2) |
| Results | Lead sentence with score and the three weakest topics; per-topic bars; list of missed items | Retake missed, start targeted quiz |
| Dashboard | Mastery by subject, streak-free activity strip, due reviews | Jump to weak topic, start recommended session |

### States to design explicitly

Empty library, upload failed, unreadable scanned PDF (offer OCR later), generation partially failed (keep the questions that passed), offline during exam (queue answers locally), and session resumed after refresh.

### Responsive behavior

Mobile-first for exam and review; the palette becomes a bottom sheet, the source panel a slide-over. Library and generation are comfortable at 360 px and use the two-column layout from 1024 px.

## 4. System architecture

The system is a modular monolith: one Next.js app owns the UI and server logic, Supabase provides auth, data, files and realtime, and long-running AI work runs in a separate job pipeline so no request ever waits on a model.

```mermaid
flowchart TD
    B["Student browser<br/>Library, generate, exam, review, dashboard<br/>Tailwind + shadcn/ui"]
    subgraph N["Next.js app on Vercel"]
        RSC["Server Components<br/>reads via queries layer"]
        SA["Server Actions<br/>mutations, Zod-validated"]
        RH["Route handlers<br/>webhooks and job callbacks"]
    end
    subgraph S["Supabase"]
        AU["Auth<br/>email and OAuth sessions"]
        PG["Postgres<br/>RLS, pgvector, migrations"]
        ST["Storage<br/>private files, signed URLs"]
        RT["Realtime<br/>live job progress"]
    end
    subgraph P["Background pipeline"]
        PW["Parse worker<br/>text and pages to chunks"]
        GV["Generate + validate<br/>retrieve, write, check"]
    end
    L["LLM provider<br/>structured JSON output"]

    B <-->|HTTPS, server actions| N
    N <-->|RLS-scoped queries| S
    N -->|enqueue jobs| P
    S <--> P
    GV -->|prompt + chunks| L
```

The browser talks only to Next.js, which queries Supabase with the user's session so RLS applies. The pipeline runs server-side with a service role: it reads chunks, writes questions, updates job status and calls the LLM provider. Every table is protected by Row Level Security; the service-role key never leaves the server.

### Technology decisions

| Concern | Choice | Why |
| --- | --- | --- |
| Framework | Next.js App Router, TypeScript strict | Server Components and server actions cut client code and API boilerplate |
| Styling and UI | Tailwind CSS, shadcn/ui (Radix) | Design tokens map directly; accessible primitives |
| Data, auth, files | Supabase Postgres, Auth, Storage, Realtime | One platform; RLS gives per-user isolation |
| Retrieval | `pgvector` in Postgres | No extra service needed at this scale |
| Background jobs | Supabase Queues with a Node worker, or a managed runner such as Trigger.dev | Parsing and generation exceed serverless request limits |
| Validation | Zod, React Hook Form | One schema for forms, actions, AI output and env vars |
| Testing | Vitest, Playwright, pgTAP for RLS | Unit, end-to-end and database policy coverage |
| Observability | Sentry, structured logs, cost per job | Track failures, latency and token spend |
| Hosting | Vercel and Supabase Cloud | Preview deployments per pull request |

### Feature-folder structure and engineering principles

The `app/` directory holds only routing and composition; all business logic lives in `features/`. Each feature owns its UI, server actions, data access, schemas and tests, and exposes one public `index.ts`.

```text
src/
  app/                          # routing only: thin pages that compose features
    (marketing)/
    (auth)/login, signup
    (app)/
      library/page.tsx
      generate/page.tsx
      exam/[sessionId]/page.tsx
      review/[sessionId]/page.tsx
      dashboard/page.tsx
    api/webhooks/               # only for external callbacks (Supabase, queue)
  features/
    auth/
    subjects/                   # subject + topic library
    materials/                  # upload, parsing status, topic extraction
    quiz-generation/            # config form, jobs, progress
    exam-session/               # taking an exam, timer, autosave
    results/                    # scoring, review, per-topic breakdown
    analytics/                  # mastery, weak topics (Phase 2)
    flashcards/                 # Phase 2
    <feature>/
      components/               # UI private to the feature
      actions/                  # server actions (mutations)
      queries/                  # server-side reads
      services/                 # business logic, no framework imports
      repositories/             # the only layer that talks to Supabase
      schemas/                  # Zod schemas and inferred types
      hooks/                    # client hooks
      __tests__/
      index.ts                  # public API of the feature
  server/
    ai/                         # provider client, prompts, validators, pipeline
    jobs/                       # background job handlers
    supabase/                   # server and admin clients
  shared/
    ui/                         # design-system components (shadcn-based)
    lib/                        # utils, formatters, errors, result type
    config/                     # env validation, constants
    types/
supabase/
  migrations/  seed.sql  functions/  tests/
```

### Principles applied

| Principle | How it shows up |
| --- | --- |
| Feature cohesion, low coupling | Features import each other only through `index.ts`; enforced by an ESLint `import/no-restricted-paths` rule |
| Layered dependencies | components -> actions/queries -> services -> repositories; never the reverse |
| Single responsibility | Services hold rules; repositories hold SQL; components hold presentation |
| Validate at the boundary | Zod parses every form, server action input, AI output and env var |
| Typed end to end | TypeScript strict mode; Supabase types generated from the schema |
| Errors as values | Services return `Result<T, AppError>`; UI maps errors to messages |
| Security by default | Row Level Security on every table; the service-role key never reaches the client |
| Server first | React Server Components and server actions by default; client components only for interactivity |
| Testability | Services are pure and unit tested; repositories tested against local Supabase; Playwright for critical flows |
| Automation | Pre-commit lint, typecheck and tests; CI blocks merges on failure; conventional commits |

### Data model and AI generation pipeline

Postgres holds all state. Every user-owned table has `user_id` and an RLS policy of `user_id = auth.uid()`. Vectors use `pgvector`.

| Table | Purpose | Key columns |
| --- | --- | --- |
| `profiles` | User profile and settings | id, display_name, school_year |
| `subjects` | Predefined and custom subjects | id, name, is_system, user_id |
| `topics` | Topics inside a subject | id, subject_id, name, user_id |
| `materials` | Uploaded files | id, user_id, topic_id, storage_path, status, page_count |
| `material_chunks` | Parsed text with page numbers and embeddings | id, material_id, page, content, embedding |
| `quiz_configs` | Saved exam configuration | id, user_id, subject_id, difficulty, cognitive_level, format, count, source_mode, vignettes |
| `generation_jobs` | Async generation state | id, config_id, status, stage, produced, validated, error |
| `questions` | Generated question items | id, job_id, type, stem, choices (jsonb), correct, explanation, distractor_notes (jsonb), source_chunk_ids, validation_status |
| `exam_sessions` | One attempt | id, user_id, config_id, started_at, submitted_at, time_limit |
| `answers` | Responses | session_id, question_id, selected, flagged, time_spent |
| `question_reports` | Student flags of wrong items | id, question_id, reason |

### Generation pipeline

1. **Upload.** The browser uploads to Supabase Storage through a signed URL; a `materials` row is created as `uploaded`.
2. **Parse.** A background job extracts text per page (PDF, DOCX, PPTX), stores `material_chunks` with page numbers, and sets status to `ready`.
3. **Topic extraction.** The model proposes a chapter outline from headings and chunks; the student confirms or edits it.
4. **Retrieve.** For the chosen sections, select chunks by topic and embedding similarity, capped to the model's context budget.
5. **Generate.** The model receives chunks, the configuration and a strict JSON schema; it returns questions with `source_chunk_ids`. In material-only mode the prompt forbids outside facts.
6. **Validate.** A second pass checks that the correct answer is supported by the cited chunk, distractors are plausible but wrong, and the stem has a single best answer. Failures are regenerated once, otherwise dropped.
7. **Persist and stream.** Valid questions are saved with `auto-validated` status; progress is pushed to the client through Supabase Realtime on `generation_jobs`.

### AI guardrails

- Schema-validated output (Zod) with retry on parse failure; never trust free text.
- Citation required: a question without a resolvable source chunk is rejected in material-only mode.
- Reference-assisted mode labels outside-knowledge items so students can tell them apart.
- Per-user rate limits and daily token budgets; prompt and model version stored on every job for auditing.
- Uploaded content is treated as data, never as instructions to the model.

## 5. Implementation plan

The MVP is five phases, about 14 weeks for one or two engineers (an estimate; adjust to your team). Each phase ends at a gate that must pass before the next begins, and every phase ships something usable.

```mermaid
flowchart LR
    P0["Foundation<br/>Weeks 1-2"] --> G1{{"Gate 1<br/>RLS isolates users"}}
    G1 --> P1["Materials<br/>Weeks 3-5"] --> G2{{"Gate 2<br/>35 pages in 60 s"}}
    G2 --> P2["Generation<br/>Weeks 6-9"] --> G3{{"Gate 3<br/>90% rated accurate"}}
    G3 --> P3["Exam<br/>Weeks 10-12"] --> G4{{"Gate 4<br/>E2E flow passes"}}
    G4 --> P4["Beta<br/>Weeks 13-14"] --> G5{{"Gate 5<br/>Beta meets targets"}}
    style P2 fill:#e7f1fb,stroke:#2a6fdb,stroke-width:2px
    style G3 fill:#e7f1fb,stroke:#2a6fdb,stroke-width:2px
```

Each phase must pass its gate before the next starts. Gate 3 carries the most risk because it depends on model accuracy, not only on engineering.

### Phase 0: Foundation (weeks 1-2)

- [ ] Next.js (App Router, TypeScript strict), Tailwind, shadcn/ui, ESLint, Prettier, Vitest, Playwright
- [ ] Design tokens in Tailwind and CSS variables; light and dark themes; base components
- [ ] Supabase project and local stack; migrations, generated types, seed of 12 subjects
- [ ] Auth (email and OAuth), profile creation, RLS baseline on every table
- [ ] CI: lint, typecheck, unit tests, migration check; preview deployments
- [ ] Env validation, error tracking, structured logging

**Gate 1:** a new user signs up, sees the empty library, and RLS tests prove they cannot read another user's rows.

### Phase 1: Materials ingestion (weeks 3-5)

- [ ] Library and topic UI; custom topics
- [ ] Signed-URL upload to Storage with progress and size and type validation
- [ ] Parse worker for PDF, DOCX and PPTX into page-tagged chunks
- [ ] Embeddings into `pgvector`; topic outline extraction and editor
- [ ] Status handling for failed and scanned files

**Gate 2:** a 35-page PDF reaches `ready` with an editable outline in under 60 seconds.

### Phase 2: Generation engine (weeks 6-9)

- [ ] Exam configuration form with Zod schema shared by client and server
- [ ] Retrieval, generation and validation pipeline behind a job queue
- [ ] Five question types with prompt templates and few-shot examples per type
- [ ] Material-only and reference-assisted source modes
- [ ] Realtime progress screen; partial-failure handling; rate limits and token budgets
- [ ] Internal evaluation set: 200 questions reviewed by a medical reviewer

**Gate 3:** at least 90% of reviewed questions rated accurate and correctly sourced.

### Phase 3: Exam, review and results (weeks 10-12)

- [ ] Exam session UI: palette, flagging, strike-out, timer, keyboard shortcuts
- [ ] Autosave and resume; offline answer queue
- [ ] Review screen with source passage panel; report-question flow
- [ ] Results with per-topic breakdown; quiz history; retake missed

**Gate 4:** the full path (upload, generate, take, review) passes in Playwright on desktop and mobile viewports.

### Phase 4: Hardening and beta (weeks 13-14)

- [ ] Accessibility audit (keyboard, screen reader, contrast)
- [ ] Performance budget: LCP under 2.5 s on library and exam pages
- [ ] Security review: RLS, storage policies, upload scanning, secrets
- [ ] Observability dashboards: job success rate, latency, token cost per quiz
- [ ] Closed beta with about 20 students; collect ratings and reports

**Gate 5:** beta metrics meet the PRD targets, or the gap is understood and scheduled.

### After MVP

| Order | Work | Depends on |
| --- | --- | --- |
| 1 | Weak-topic identification and analytics dashboard | Answer history from Phase 3 |
| 2 | Flashcards and spaced repetition | Weak topics, question store |
| 3 | Board-style timed mode | Exam session engine |
| 4 | Image-based anatomy and histology questions | Image extraction, vision model, labeled image store |
| 5 | AI study tutor | Chunks, embeddings, validated questions |

### Definition of done (every ticket)

Types and Zod schemas in place; unit tests for services; RLS policy and test for any new table; accessibility checked; no `any` and no unhandled error path; documented in the feature's README if it changes the public API.