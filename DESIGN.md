# Design

<!-- impeccable:design-schema 1 -->

## World

**The Study Desk** — a medical student's desk the night before an exam. Deep-green desk ground with halftone dot steps in named inks (no blended gradients); paper sheets carry the work. Approved via Impeccable direction round 2026-12-21 (seed `4d0c6f5ad0a42785`), raised by six challenger disciplines: locked palette, fixed tabular places, ink-intensity recency, a level source legend, material state change, printed labels where objects sit.

Scope: the marketing landing page only (`src/app/(marketing)/`). The app shell keeps its incumbent tokens in `src/app/globals.css` until a separate decision migrates it. Palette note (2026-12-22): the landing page palette reverted to the previous teal/cream theme (`globals.css` tokens: primary `hsl(172 74% 24%)`, background `hsl(40 33% 98%)`, dark primary `hsl(170 47% 49%)`) for consistency with the dashboard; auth/app-shell surfaces still use the Study Desk inks below.

## Color

Locked ink palette (page-scoped CSS variables in `landing.module.css`):

| Token                 | Light     | Dark      | Role                                                  |
| --------------------- | --------- | --------- | ----------------------------------------------------- |
| `--desk-deep`         | `#0f2e27` | `#071612` | Desk ground                                           |
| `--paper`             | `#fbf7ee` | `#142a23` | Sheet surface                                         |
| `--paper-deep`        | `#f3ecdb` | `#1a352b` | Recessed sheet / selected option                      |
| `--ink`               | `#1c1917` | `#ede6d6` | Primary text                                          |
| `--ink-soft`          | `#57534e` | `#b8bfae` | Secondary text (tinted from ink, never gray-on-color) |
| `--signal`            | `#c2410c` | `#fb923c` | Primary action ink                                    |
| `--signal-foreground` | `#fff7ed` | `#431407` | Text on signal (light 4.88:1, dark 6.92:1)            |
| `--correct-ink`       | `#14665a` | `#5eead4` | Correct-answer state                                  |
| `--highlight`         | `#f5d76e` | `#92600a` | Source highlight wash                                 |

Intermediate tones are halftone dot steps of these inks, never gradients or blur glows.

## Typography

- Display/rubric: **Barlow Condensed** 500–700, uppercase, tight leading (0.92) — exam-rubric voice for headlines, labels, counts, buttons.
- Sheet/text: **Libre Franklin** 400/600/700 — body copy, questions, explanations.
- Numbers: tabular figures in fixed places; counts never shift layout.
- Loaded scoped to the landing page via `next/font/google` variables `--font-rubric` / `--font-sheet` in `page.tsx`; the app's Inter/Newsreader/JetBrains stack is unchanged.

## Composition

- First viewport is the desk: rubric headline + factual subcopy + primary action on the left; a rotated paper sheet stack on the right — source slide peeking behind, working practice item in front.
- The demo item (`study-desk-item.tsx`) is the proof: native radios, disabled-until-selected check, correct/wrong rendered as ink-state change, explanation with `<mark>` highlight, fixed source legend at the foot, reset. Content is synthetic and labeled as such.
- Below: how-it-works as a numbered ledger (sequence carries information, so numbers stay), benefits as ruled rows without icon tiles, an illustrative topic-insights table, and a halftone closing band. No kickers above headings, no nested cards, no floating chips, no glass/blur decoration.
- Motion: one authored moment — sheets settle in on load; the explanation inks in on check. `prefers-reduced-motion` disables both.

## Accessibility

Skip link, landmarks, real radio inputs with visible focus, `aria-live` for the explanation, disabled states, contrast ≥4.5:1 for body and primary actions in both themes, and full dark-mode parity via the `.dark` token overrides.
