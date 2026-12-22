---
version: 1
slug: "ubjects-components-subjectlibraryview-tsx-bc867790"
primary_target: "src/features/subjects/components/SubjectLibraryView.tsx"
related_targets: ["src/shared/ui/page-header.tsx"]
---

Scope: subjects list page (`SubjectLibraryView`, `AddSubjectForm`, shared `PageHeader` title). Mode: Operate inside the landing-aligned shell theme. Preserve data, links, table semantics, add-subject flow, scroll-to-form action, empty state copy.

## Direction contract

- **THESIS:** Subjects are a desk ledger, not pastel cards — rubric column heads, hairline rows, tabular counts, square printed tags.
- **OWN-WORLD:** Inherited landing/shell tokens; square paper sheet with 2px ink rule, Barlow Condensed rubric titles/heads over Libre Franklin text, orange CTA on paper.
- **STORY:** Student scans subjects at a glance, sees counts and review load, opens one, or adds a custom subject in the same sheet language.
- **FIRST VIEWPORT:** Rubric "Subjects" title + Add subject outline action, ledger sheet, add-subject sheet below.
- **FORM:** Extension of the landing world; no new roll (seed:4d0c6f5ad0a42785 family).
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
