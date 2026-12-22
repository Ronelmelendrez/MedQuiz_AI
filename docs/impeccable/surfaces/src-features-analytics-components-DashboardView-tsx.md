---
version: 1
slug: "es-analytics-components-dashboardview-tsx-fcca9535"
primary_target: "src/features/analytics/components/DashboardView.tsx"
related_targets: ["src/app/(app)/dashboard/page.tsx"]
---

Scope: dashboard only (`src/features/analytics/components/DashboardView.tsx` + loading fallback in `src/app/(app)/dashboard/page.tsx`). Mode: Operate inside the landing-aligned shell theme (old teal/cream tokens, rubric/sheet type, on-paper burnt-orange CTA). Preserve all data, copy, links, aria meter/labels, and empty states.

## Direction contract

- **THESIS:** The dashboard is the student's desk ledger — the same paper sheets and printed rules as the landing page, numbers in fixed tabular places. Refuses the rounded pastel stat-card grid with icon tiles.
- **OWN-WORLD:** Inherited landing/shell tokens (`--paper`, `--ink`, `--signal` teal, `--cta` orange on paper, `--rule`, correct/flag semantics); square sheets, 2px ink header rules, Barlow Condensed rubric titles/labels over Libre Franklin text.
- **STORY:** Student opens the dashboard, reads the stat ledger, sees 14-day practice rhythm, weak topics to revisit, and subject mastery — each section a sheet matching the surfaces they came from.
- **FIRST VIEWPORT:** Rubric "Dashboard" title + orange Start a quiz action, stat ledger strip, then activity/weak-topics sheets.
- **FORM:** Extension of the landing world; no new roll (seed:4d0c6f5ad0a42785 family).
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
