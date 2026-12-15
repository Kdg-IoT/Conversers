# Decisions

Answers to open or unclear points in the spec. Newest at the bottom.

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

## Known constraint (to discuss later)

RLS relies on `auth.uid()` from Supabase Auth. When we switch to Roomi login, Supabase must still issue the session (e.g. Roomi as an OIDC / third-party auth provider in Supabase), otherwise RLS has no user. The `AuthAdapter` hides the login UI/flow but not this.
