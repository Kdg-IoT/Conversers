# GROEP 4 - CONVERSERS

| Name              | GitHub name       |
| ----------------- | ----------------- |
| Michael Kaethoven | michael.kaethoven |
|                   |                   |
|                   |                   |
|                   |                   |
|                   |                   |

## Roomi Smart Notetaker — backend + web

KDG Graduaat IoT, integratieproject 2026/2027 (group Conversers), for School of Work.

An ESP32 device records spoken reflections and peer reviews. This repo takes the uploaded
audio, turns it into a transcript and makes it available to the Roomi app via webhooks.
It also has a Next.js site to view recordings and transcripts. The firmware lives elsewhere.

Decisions on open spec points: [docs/DECISIONS.md](docs/DECISIONS.md).

## Requirements

- Node.js **26 LTS** (≥ 22.13 also works)
- Access to the Supabase Cloud project (EU region). There is no local Supabase stack; Docker is not needed.

## Setup

```bash
npm install
cp .env.example .env.local     # fill in URL + publishable key from the Supabase dashboard
npx supabase login             # once per machine, opens the browser
npm run db:link -- --project-ref <project-ref>
npm run dev                    # http://localhost:3000
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Next.js dev server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no emit |
| `npm test` | Unit tests (Vitest) |
| `npm run db:link` | Link the Supabase CLI to the cloud project (once) |
| `npm run db:push` | Apply new migrations in `supabase/migrations/` to the cloud project |
| `npm run db:types` | Regenerate `src/types/database.ts` from the cloud schema (after every migration) |

`npm run lint && npm run typecheck` must pass before every commit.
Schema changes only via migrations + `db:push`, never by hand in the dashboard.

## Structure

```
src/
  app/                 routes (App Router)
  lib/auth/            AuthAdapter + Supabase adapter (only place that calls Supabase Auth)
  lib/supabase/        Supabase clients
  proxy.ts             session refresh + login redirect for pages
supabase/
  config.jsonc         CLI config
  migrations/          schema + RLS, one thing per migration
docs/
  DECISIONS.md
```
