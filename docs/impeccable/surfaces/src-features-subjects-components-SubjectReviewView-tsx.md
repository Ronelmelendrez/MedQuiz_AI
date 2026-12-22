---
version: 1
slug: "subjects-components-subjectreviewview-tsx-7f40b4b5"
primary_target: "src/features/subjects/components/SubjectReviewView.tsx"
related_targets: []
---

Scope: subject Review page (`SubjectReviewView`, filters, `RetakeQuizButton`, shared `LoadMore`). Mode: Operate inside the landing-aligned shell theme. Preserve grouping, filtering, load-more pagination/focus, retake action, copy, and aria-live counts. Answer states follow landing semantics: correct = green, your wrong answer = red.

## Direction contract

- **THESIS:** Review is a marked-up answer key on paper sheets — filters as a ledger bar, each quiz a ruled sheet, correct/incorrect inks matching the landing demo.
- **OWN-WORLD:** Inherited shell tokens; square sheets, 2px ink header rules, rubric titles/labels/tags, correct/incorrect ink tokens, square selects and buttons.
- **STORY:** Student filters missed/flagged questions by topic/total/status, reads each item with source and explanation, sees correct vs their answer at a glance, retakes the quiz or loads more.
- **FIRST VIEWPORT:** Intro line, filter sheet, first quiz sheet with rubric title and first question's choices in answer-state inks.
- **FORM:** Extension of the landing world; no new roll (seed:4d0c6f5ad0a42785 family).
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
