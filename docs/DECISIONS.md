# Decisions

Answers to open or unclear points in the spec. Newest at the bottom.
Code paths below (`src/…`, `supabase/…`, `scripts/…`) are relative to `server/`.

## 2026-12-15 — Kickoff

| # | Topic | Decision |
|---|---|---|
| 1 | `school_id` on every tenant table | Added everywhere, also on join tables (`class_students`, `class_teachers`), `transcripts`, `device_link_codes` and `webhook_deliveries`. Composite foreign keys keep child rows in the same school as their parent. |
| 2 | Who manages `ai_config` | An **app admin** (platform level), not a school admin. App admins sit in a separate `app_admins` table, so `profiles.role` stays student/teacher/admin per school. |
| 3 | Webhook signing secret | Stored in **Supabase Vault**. `webhook_endpoints` holds only the Vault secret id. The secret is read server-side with the service role, only when signing. |
| 4 | User creation | Not needed for now. No public signup (disabled in the Supabase dashboard: Authentication → Sign In / Providers); users come from the seed. |
| 5 | Name visibility | Students can't see other students' names. Teachers can't see other teachers' names. Teachers can see the students in classes they teach (needed for the teacher view). |
| 6 | Roles per user | One role per user is fine. |
| 7 | Seed | 1 main school (2 classes, 2 teachers, 4 students, 1 admin) plus a small 2nd school for cross-tenant RLS tests. |
| 8 | RLS tests | Vitest integration tests (`npm run test:rls`), run against the cloud project (see #10). |
| 9 | Firmware | No ESP code in this repo for now; the device API contract only. |
| 10 | Local vs cloud | **Supabase Cloud only**, no local stack (no Docker). Migrations still live in `supabase/migrations/` and are applied with `supabase db push`; types come from `supabase gen types --linked`. |
| 11 | Node.js | Node 26 LTS for development. |
| 12 | Login | **Username + password.** Supabase Auth stays underneath (RLS needs `auth.uid()`, and it handles hashing, sessions and rate limiting). Each username maps to an internal address `<username>@users.roomi.invalid` that can never receive mail; users never see it. Usernames: 3–32 chars, lowercase letters, digits, `.`, `-`, `_`. No self-service password reset (no real email) — an admin resets passwords. |

## 2026-12-15 — Milestone 2 (implementation choices)

| # | Topic | Choice |
|---|---|---|
| 13 | Seeding | `scripts/seed.ts` (`npm run db:seed`) instead of `seed.sql`: users must be created via the Supabase Auth admin API. All seed users share `SEED_PASSWORD` from `.env.local`. Seed data lives in `tests/fixtures/seed-data.ts`, shared with the RLS tests. |
| 14 | RLS helpers | SECURITY DEFINER functions in a `private` schema (not exposed via the API): `current_school_id()`, `current_user_role()`, `is_class_teacher()`, `is_class_student()`, `teacher_can_see_student()`. |
| 15 | Least privilege | Table grants are explicit; `anon` gets nothing. Columns that must never change via the API (`id`, `school_id`, `username`) get no UPDATE grant. Profiles are never inserted/deleted via the API. |
| 16 | Class membership | A database trigger checks that class students have role `student` and class teachers role `teacher`. |

## 2026-12-16 — Repository layout

| # | Topic | Choice |
|---|---|---|
| 17 | Layout | Monorepo: `docs/` (documentation), `server/` (Next.js + Supabase), `firmware/` (ESP32, no code yet). npm commands run from `server/`. |

## 2026-12-16 — Hardware

| # | Topic | Decision |
|---|---|---|
| 18 | Device hardware | Adafruit ESP32 Feather V2 instead of the DFRobot FireBeetle ESP32-E. Full parts list in `firmware/README.md`. |
| 19 | Microphone | The Whadda WPSE309 we have is a sound detector, not suitable for speech recording; only for testing. A MAX9814 (analog, AGC) is ordered and will be the recording mic. Audio format stays 16 kHz, 16-bit mono WAV. |

## 2026-12-17 — Milestone 3 (devices)

| # | Topic | Decision |
|---|---|---|
| 20 | Link codes | The device has no screen or NFC writer, so an **unlinked device asks for a code** (`POST /api/device/link-code`, 8 chars, 15 min, one-time) and shows `/link/{code}` as a QR code on its Wi-Fi setup page. The user confirms on that page (logged in, same school); `public.claim_device()` links it. A linked device can only be moved to another user by an admin. |
| 21 | Device provisioning | `scripts/create-device.ts` (`npm run device:create`) creates the device and prints its token once; the admin panel (milestone 7) replaces it. Token = `rdt_` + 32 random bytes, stored as SHA-256 hex. |
| 22 | Device API errors | Body is always `{ "error": "<code>" }`. Besides the spec's 401/409/413: 400 `invalid_body`, 404 `not_found`, 422 `not_uploaded` / `size_mismatch`, 500 `server_error`. *complete* checks the stored file's size and is idempotent. Full list in `docs/DEVICE_API.md`. |
| 23 | Upload limits | `duration_s` max 900 (the assumed 15 min, still OPEN). Bucket `recordings`: private, WAV only, 30 MiB per file, no storage policies (only the service role and signed upload URLs). Signed upload URLs last 2 h (fixed by Supabase). |
| 24 | Recordings table | Added `content_type` and `size_bytes` to the spec's columns. Deleting a device keeps its recordings (`device_id` set to null). |
| 25 | Login redirect | Logged-out users are sent to `/login?next=<path>` and come back there after login (same-site paths only), so scanning a link QR works when logged out. |
| 26 | Test audio | No Dutch TTS voice on the dev machine: `tests/fixtures/sample-en.wav` (English TTS, 16 kHz mono) for now. `sample-nl.wav` (the fake device's default) still has to be recorded. |

## 2026-12-18 — Milestone 4 (transcription)

| # | Topic | Decision |
|---|---|---|
| 27 | KDG AI settings | Endpoint and model are still unknown (spec §10), so they live in env vars: `KDG_AI_BASE_URL`, `KDG_AI_MODEL`, `KDG_AI_API_KEY`. The active `ai_config` row (provider `kdg`) leaves `base_url`/`model` empty and falls back to those; once filled in (admin panel, milestone 7), the row wins. Only `kdg` has this fallback. |
| 28 | `ai_config` | Platform-wide (no `school_id`, see #2). One active row (unique index). `api_key_ref` is an env var **name** and must end in `_API_KEY` (checked in the DB and in code), so it can never point at the service-role key. No API access for anyone until the app-admin panel (milestone 7). |
| 29 | Starting transcription | The *complete* route processes the recording with `after()`, right after answering the device. No HTTP call to ourselves (that would break behind Vercel deployment protection). `POST /api/process` (Bearer `PROCESS_SECRET`) starts one by hand or from a Supabase Database Webhook. |
| 30 | Retries | Max 3 attempts per recording. `claim_recording_for_processing()` claims atomically, so parallel triggers never transcribe twice. A run still `processing` after 15 min counts as dead and may start again; if that was the last attempt, the cron marks it `failed`. Missing provider settings cost no attempt: the recording keeps waiting. A failed recording keeps its audio. `recordings.error` holds only a short reason (e.g. the HTTP status), since students can read it; the provider's own error text goes to the server log. |
| 31 | Retry cron | `GET /api/cron/retry` (Bearer `CRON_SECRET`), daily at 03:00 UTC in `vercel.json`, because Vercel Hobby only allows daily cron jobs (more often on Pro). It removes `pending_upload` recordings older than 3 h without a file (with a file: after 7 days, the device may still complete), deletes audio left behind on `done` recordings, and processes waiting/failed/stuck ones, 3 at a time, while time allows. |
| 32 | Audio deletion | Order: save transcript → delete audio → mark `done`. If deleting fails, the recording is still `done` but keeps `storage_path`, and the cron deletes the file later. If a run stops after saving the transcript, the next run sees the transcript and only finishes (no second transcription). |
| 33 | Provider call | `OpenAICompatibleProvider` calls `<base>/audio/transcriptions` with plain `fetch` (no SDK). `response_format` `verbose_json` by default (language + segments); `ai_config.options` can switch to `json`. The language comes from the user (see #35); `detected_language` is stored as an ISO 639-1 code. Timeout 240 s (Vercel stops functions at 300 s). |
| 34 | Transcripts | Readable by whoever can read the recording (the policy reuses the recordings policies). No writes via the API until transcript editing (milestone 6). |
| 35 | Language per user | KDG AI (`whisper-turbo`) does not detect the language: without `language` it always answers `nl`. So `profiles.language` (`nl`/`fr`/`en`, default `nl`) is sent as the language with every transcription of that user's recordings and stored as `detected_language` when the provider reports none. Only admins of the school can change it (existing admin update policy); students and teachers cannot. |

## Known constraint (to discuss later)

RLS relies on `auth.uid()` from Supabase Auth. When we switch to Roomi login, Supabase must still issue the session (e.g. Roomi as an OIDC / third-party auth provider in Supabase), otherwise RLS has no user. The `AuthAdapter` hides the login UI/flow but not this.
