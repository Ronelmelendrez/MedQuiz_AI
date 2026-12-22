---
version: 1
slug: "cts-components-subjectworkspaceheader-tsx-a7b22806"
primary_target: "src/features/subjects/components/SubjectWorkspaceHeader.tsx"
related_targets: ["src/features/subjects/components/SubjectOverviewView.tsx"]
---

Scope: subject detail workspace (`SubjectWorkspaceHeader` shared by all tabs, `SubjectOverviewView`). Mode: Operate inside the landing-aligned shell theme. Preserve tabs/routes/aria-current, review count, stat values, topics table semantics, recent activity, review link, empty copy.

## Direction contract

- **THESIS:** The subject workspace header is a ledger cover sheet — rubric subject title, square printed tags, tab ledger ruled in ink. Refuses the serif heading with pills and muted tab bars.
- **OWN-WORLD:** Inherited landing/shell tokens; square sheets, 2px ink rules, Barlow Condensed rubric titles/labels, signal-teal active tab underline, tabular counts.
- **STORY:** Student opens a subject, reads counts and review load, moves between Overview/Topics/Quizzes/Review without the chrome changing identity.
- **FIRST VIEWPORT:** Rubric subject name + Custom tag, tab ledger, review-status line, stat ledger sheet, topics/activity sheets.
- **FORM:** Extension of the landing world; no new roll (seed:4d0c6f5ad0a42785 family).
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
