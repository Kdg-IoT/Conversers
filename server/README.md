# Server — backend + website

Next.js-app en Supabase (database, authenticatie, opslag) voor de Roomi Smart Notetaker:
upload-API voor het toestel, transcriptiepipeline, webhooks naar Roomi en de website.

Alle commando's hieronder voer je uit in deze map `server/`.
Beslissingen over open punten uit de spec: [../docs/DECISIONS.md](../docs/DECISIONS.md).

## Vereisten

- Node.js **26 LTS** (≥ 22.13 werkt ook)
- Toegang tot het Supabase Cloud-project (EU-regio). Er is geen lokale Supabase; Docker is niet nodig.

## Installatie

```bash
cd server
npm install
cp .env.example .env.local     # vul URL + publishable key in uit het Supabase-dashboard
npx supabase login             # één keer per computer, opent de browser
npx supabase link --project-ref <project-ref>
npm run dev                    # http://localhost:3000
```

## Scripts

| Commando | Wat het doet |
|---|---|
| `npm run dev` | Next.js-ontwikkelserver |
| `npm run build` | Productiebuild |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript-controle (zonder output) |
| `npm test` | Unittests (Vitest) |
| `npm run test:rls` | Beveiligingstests (RLS) tegen het dev-project — vereist de seed |
| `npm run db:push` | Nieuwe migraties uit `supabase/migrations/` toepassen op het cloudproject |
| `npm run db:types` | `src/types/database.ts` opnieuw genereren uit het cloudschema (na elke migratie) |
| `npm run db:seed` | Seed-scholen, -gebruikers en -klassen aanmaken/bijwerken (alleen dev-project) |
| `npm run device:create -- --school <id> --name "<naam>"` | Toestel aanmaken; toont het token één keer |
| `npm run device:fake` | Simuleert de ESP32: koppelen, upload aanvragen, WAV uploaden, afronden (zie [../docs/DEVICE_API.md](../docs/DEVICE_API.md)) |

`npm run lint && npm run typecheck` moeten slagen vóór elke commit.
Schemawijzigingen alleen via migraties + `db:push`, nooit met de hand in het dashboard.

## Seed-gebruikers (dev-project)

Alle seed-gebruikers loggen in met het `SEED_PASSWORD` uit `.env.local`.

| School | Gebruikersnaam | Rol | Klassen |
|---|---|---|---|
| School of Work Gent | `admin.a` | admin | — |
| | `teacher.a1` | leerkracht | Klas 1 |
| | `teacher.a2` | leerkracht | Klas 2 |
| | `student.a1`, `student.a2` | student | Klas 1 |
| | `student.a3`, `student.a4` | student | Klas 2 |
| Testschool B | `teacher.b1` | leerkracht | Klas B |
| | `student.b1` | student | Klas B |

## Toestel testen zonder ESP32

```bash
npm run dev
npm run device:create -- --school a0000000-0000-4000-8000-000000000001 --name "Testtoestel"
DEVICE_TOKEN=rdt_... npm run device:fake -- --file tests/fixtures/sample-en.wav
```

Is het toestel nog niet gekoppeld, dan toont het script een koppellink. Open die, log in
(bv. als `student.a1`) en klik op **Link device**; daarna loopt de upload verder.

## Structuur

```
src/
  app/                 routes (App Router)
  app/api/device/      device-API (token per toestel, service role)
  lib/auth/            AuthAdapter + Supabase-adapter (enige plek die Supabase Auth aanroept)
  lib/devices/         device-tokens, koppelcodes, API-schema's
  lib/supabase/        Supabase-clients
  types/database.ts    gegenereerde databasetypes
  proxy.ts             sessie vernieuwen + doorsturen naar login voor pagina's
supabase/
  config.jsonc         CLI-configuratie
  migrations/          schema + RLS, één ding per migratie
scripts/seed.ts        dev-project vullen met seed-data
scripts/create-device.ts  toestel + token aanmaken
scripts/fake-device.ts    ESP32 simuleren tegen de device-API
tests/
  fixtures/            seed-data (gedeeld door seed-script en tests)
  rls/                 beveiligingstests per tabel
```
