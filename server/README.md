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

## Transcriptie (milestone 4)

Na `complete` transcribeert de server de opname meteen (na het antwoord aan het toestel),
slaat het transcript op in `transcripts`, wist de audio en zet de opname op `done`.

**Instellen** in `.env.local` (zie `.env.example`):

| Variabele | Wat |
|---|---|
| `KDG_AI_BASE_URL` | Basis-URL van KDG AI's OpenAI-compatibele API, t.e.m. de versie (bv. `https://…/v1`) |
| `KDG_AI_MODEL` | Naam van het speech-to-text-model |
| `KDG_AI_API_KEY` | API-sleutel van KDG AI |
| `PROCESS_SECRET` | Geheim voor `POST /api/process` (min. 16 tekens) |
| `CRON_SECRET` | Geheim voor `GET /api/cron/retry`; op Vercel in de projectinstellingen |

Welke provider actief is, staat in de tabel `ai_config` (één actieve rij, nu `kdg`). Laat
`base_url`/`model` daar leeg, dan gebruikt de server de env-variabelen hierboven.

**Testen:** zet de variabelen, `npm run dev`, en stuur een opname met `npm run device:fake`.
Volg de status in de tabel `recordings`. Een opname met de hand (opnieuw) starten:

```bash
curl -X POST -H "Authorization: Bearer $PROCESS_SECRET" -H "Content-Type: application/json" \
  -d '{"recording_id":"<id>"}' http://localhost:3000/api/process
# {"status":"done"} | {"status":"failed","error":"…"} | {"status":"skipped"} | {"status":"not_configured",…}
```

Mislukt een opname, dan probeert de retry-job (`/api/cron/retry`, dagelijks via `vercel.json`)
opnieuw, tot 3 pogingen in totaal. Ontbrekende KDG-instellingen kosten geen poging.

## Structuur

```
src/
  app/                 routes (App Router)
  app/api/device/      device-API (token per toestel, service role)
  lib/auth/            AuthAdapter + Supabase-adapter (enige plek die Supabase Auth aanroept)
  app/api/process/     transcriptie van één opname starten (intern, PROCESS_SECRET)
  app/api/cron/retry/  retry-job (Vercel Cron, CRON_SECRET)
  lib/devices/         device-tokens, koppelcodes, API-schema's
  lib/transcription/   TranscriptionProvider + adapters (enige plek die een AI-dienst aanroept)
  lib/processing/      pipeline: claim → transcriberen → transcript opslaan → audio wissen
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
