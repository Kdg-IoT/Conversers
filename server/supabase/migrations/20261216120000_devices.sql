-- Recording devices (ESP32). Each device belongs to a school and is linked to
-- at most one user, the owner of its recordings.
--
-- Device auth (CLAUDE.md rule 8): the device sends a per-device token; only
-- its SHA-256 hash is stored. The device API runs server-side with the
-- service role, so devices never touch the Data API directly.
--
-- Access:
--   users  : read the devices linked to them.
--   admins : read every device in their school.
--   Nobody reads token_hash or writes devices via the API. Devices are
--   created by scripts/create-device.ts (later: the admin panel) and linked
--   through public.claim_device() (next migration).

create table public.devices (
  id           uuid primary key default gen_random_uuid(),
  school_id    uuid not null references public.schools (id) on delete restrict,
  -- Null until a user claims the device. linked_at is set together with it.
  user_id      uuid,
  name         text not null check (length(trim(name)) > 0),
  token_hash   text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  linked_at    timestamptz,
  last_seen_at timestamptz,
  created_at   timestamptz not null default now(),
  unique (id, school_id),
  -- A device can only be linked to a user in its own school. Deleting the
  -- user unlinks the device (only user_id is cleared, school_id stays).
  foreign key (user_id, school_id)
    references public.profiles (id, school_id) on delete set null (user_id)
);

create index devices_school_id_idx on public.devices (school_id);
create index devices_user_id_idx on public.devices (user_id);

-- ---------------------------------------------------------------------------
-- Privileges: read only, and never the token hash.
-- ---------------------------------------------------------------------------

revoke all on table public.devices from anon, authenticated;
grant select (id, school_id, user_id, name, linked_at, last_seen_at, created_at)
  on table public.devices to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.devices enable row level security;

create policy "devices: users read devices linked to them"
  on public.devices for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "devices: admins read devices in their school"
  on public.devices for select
  to authenticated
  using (
    (select private.current_user_role()) = 'admin'
    and school_id = (select private.current_school_id())
  );
