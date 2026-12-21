# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Medical students. Primary situation: studying for exams from their own coursework — lecture notes, slides, and PDFs they already have. Job: turn those materials into focused practice questions, learn from each answer's explanation, and spot which topics to review next.

## Product Purpose

MedQuiz AI turns a student's uploaded medical course materials into topic-based practice quizzes (multiple-choice and situational/multi-select), timed exam sessions, flashcards, answer review, and topic insights. Success: the student practices from their own materials instead of generic question banks, understands why answers are correct, and knows what to review next. It is independent AI study practice — generated content may be inaccurate; it is not medical advice or official board-exam material.

## Positioning

Questions are generated from the student's own reviewed course materials (ingested documents, OCR/visual analysis, review-gated chunk sets), not from a fixed generic question bank. That source-grounding is the mechanism aneighboring generic quiz app cannot truthfully copy.

## Operating Context

Web app (Next.js App Router, Supabase auth/data/storage, Groq-compatible AI generation). Students upload PDF/DOCX/PPTX/text materials, pick a subject and topic and difficulty, run a practice/exam session, then review explanations and topic insights. Public landing page at `/` drives account creation at `/auth/sign-up` and login at `/auth/login`.

## Capabilities and Constraints

- Confirmed: document ingestion with OCR fallback and page review/approval; staged/active chunk sets protect prior quiz sources; AI question generation; exam sessions, flashcards, results, history, analytics; subject/topic libraries; account settings and deletion.
- Constraints: never expose service-role/AI/OCR secrets client-side; generated content may be inaccurate and must carry that disclaimer; no invented testimonials, pricing, benchmarks, or customer claims on marketing surfaces.
- Landing-page scope confirmed 2026-12-21: preserve routes (`/auth/sign-up`, `/auth/login`), legal links, disclaimer, and accessibility (skip link, focus, reduced motion, dark mode via theme toggle); visual world and section structure may be replaced. Existing teal/Newsreader look is an anti-reference for the landing page, not a brand commitment.

## Brand Commitments

Name: MedQuiz AI. Voice: plain, factual, exam-focused; no hype claims. No binding visual identity is preserved by this record.

## Evidence on Hand

Repository evidence: `README.md` (capabilities/stack), `src/app/(marketing)/page.tsx` (current landing copy/routes), e2e smoke tests for marketing/login routes. No testimonials, pricing, or metrics exist — do not fabricate them. Demonstration quiz content on the landing page must be labeled illustrative/synthetic.

## Product Principles

1. Practice from the student's own coursework, visibly sourced.
2. Every answer teaches: explanation and source over score.
3. Insights point to the next review action, not vanity metrics.
4. Honest limits: generated content can be wrong; say so.

## Accessibility & Inclusion

Skip-to-content link, visible focus rings, `prefers-reduced-motion` support, semantic landmarks/headings, and light/dark themes are incumbent requirements to preserve.
