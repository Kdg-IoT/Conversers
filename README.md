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
npx supabase link --project-ref <project-ref>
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
| `npm run test:rls` | Security (RLS) tests against the dev project — needs the seed |
| `npm run db:push` | Apply new migrations in `supabase/migrations/` to the cloud project |
| `npm run db:types` | Regenerate `src/types/database.ts` from the cloud schema (after every migration) |
| `npm run db:seed` | Create/refresh the seed schools, users and classes (dev project only) |

## Seed users (dev project)

All seed users log in with the `SEED_PASSWORD` from `.env.local`.

| School | Username | Role | Classes |
|---|---|---|---|
| School of Work Gent | `admin.a` | admin | — |
| | `teacher.a1` | teacher | Klas 1 |
| | `teacher.a2` | teacher | Klas 2 |
| | `student.a1`, `student.a2` | student | Klas 1 |
| | `student.a3`, `student.a4` | student | Klas 2 |
| Testschool B | `teacher.b1` | teacher | Klas B |
| | `student.b1` | student | Klas B |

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
