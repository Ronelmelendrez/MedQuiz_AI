# MedQuiz AI

MedQuiz AI is a Next.js App Router application organized around feature-owned
business logic.

## Development

1. Copy `.env.example` to `.env.local` and set the Supabase URL and publishable
   key.
2. Install dependencies with `npm install`.
3. Start the development server with `npm run dev`.

## Source layout

- `src/app/` contains route entry points and composition.
- `src/features/` contains feature-owned UI and application layers.
- `src/server/` contains server-side integrations such as Supabase clients.
- `src/shared/` contains reusable UI, utilities, configuration, and types.
- `supabase/` is reserved for migrations, seed data, functions, and tests.

Feature-to-feature imports must use the feature's public `index.ts` entry point.
