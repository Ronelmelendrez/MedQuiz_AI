---
version: 1
slug: "src-features-auth-components-auth-page-shell-tsx"
primary_target: "src/features/auth/components/auth-page-shell.tsx"
related_targets: ["src/features/auth/components/login-form.tsx","src/features/auth/components/sign-up-form.tsx"]
---

Scope: auth surfaces only (`src/features/auth/components/auth-page-shell.tsx`, `login-form.tsx`, `sign-up-form.tsx`, `auth-panel-switcher.tsx`, plus thank-you page sharing the shell). Mode: Operate (forms) inside the established Study Desk world from the landing page. Audience: medical students signing in / creating an account. Job: complete auth without friction. Preserve all form logic, ids, autocomplete, error ids, headings ("Sign in to MedQuiz", "Create your account"), button texts, Google OAuth, terms/privacy links, disclaimer.

## Direction contract

- **THESIS:** The sign-in form is a paper sheet on the same desk as the landing page — same inks, same rubric type, same printed-label discipline. Refuses the generic centered card on a cream gradient.
- **OWN-WORLD:** Inherited Study Desk: desk-deep halftone panel, paper sheets, Barlow Condensed rubric + Libre Franklin sheet text, signal-orange primary action, square corners, 2px ink header rule.
- **STORY:** Student lands from the marketing page, recognizes the desk, fills a familiar sheet-form, switches login/signup via the sheet-swap animation, and is in.
- **FIRST VIEWPORT:** Left desk panel with rubric headline and a real-text mini practice sheet; right paper ground with the form sheet centered. Mobile: desk band with brand, then the sheet.
- **FORM:** Extension of the landing world (no new roll; seed:4d0c6f5ad0a42785 carried from the surface family).
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
