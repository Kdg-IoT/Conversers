-- Device linking (docs/SPEC.md §4, docs/DECISIONS.md #20).
--
-- Flow: an unlinked device asks POST /api/device/link-code for a short-lived
-- code and shows it on its Wi-Fi setup page as a QR code to /link/{code}. The
-- logged-in user opens that page and confirms; public.claim_device() then
-- links the device to them.
--
-- Codes are one-time use and expire after 15 minutes (set by the API).
--
-- Access: nobody reads or writes this table via the API. The device API uses
-- the service role; users only go through claim_device().

create table public.device_link_codes (
  id         uuid primary key default gen_random_uuid(),
  school_id  uuid not null,
  device_id  uuid not null,
  -- Same alphabet as src/lib/devices/link-code.ts (no 0/O, 1/I/L).
  code       text not null unique check (code ~ '^[A-HJKMNP-Z2-9]{8}$'),
  expires_at timestamptz not null,
  used_at    timestamptz,
  created_at timestamptz not null default now(),
  foreign key (device_id, school_id)
    references public.devices (id, school_id) on delete cascade
);

create index device_link_codes_device_id_idx on public.device_link_codes (device_id);
create index device_link_codes_school_id_idx on public.device_link_codes (school_id);

revoke all on table public.device_link_codes from anon, authenticated;
alter table public.device_link_codes enable row level security;
-- No policies: only the service role and claim_device() touch this table.

-- ---------------------------------------------------------------------------
-- claim_device: links the device behind a valid code to the calling user.
--
-- Errors (message is what the app maps to a user-facing text):
--   link_code_invalid     : unknown, expired, used, or from another school
--                           (one message for all, so nothing leaks)
--   device_already_linked : the device belongs to someone else; an admin
--                           must unlink it first
-- ---------------------------------------------------------------------------

create function public.claim_device(p_code text)
returns table (device_id uuid, device_name text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id   uuid := (select auth.uid());
  v_school_id uuid := private.current_school_id();
  v_code_id   uuid;
  v_device    public.devices%rowtype;
begin
  if v_user_id is null or v_school_id is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select c.id, c.device_id into v_code_id, device_id
  from public.device_link_codes c
  where c.code = upper(trim(p_code))
    and c.school_id = v_school_id
    and c.used_at is null
    and c.expires_at > now()
  for update;

  if v_code_id is null then
    raise exception 'link_code_invalid' using errcode = 'P0001';
  end if;

  select * into v_device from public.devices d where d.id = device_id for update;

  if v_device.user_id is not null then
    raise exception 'device_already_linked' using errcode = 'P0001';
  end if;

  update public.device_link_codes set used_at = now() where id = v_code_id;
  update public.devices
    set user_id = v_user_id, linked_at = now()
    where id = v_device.id;

  device_name := v_device.name;
  return next;
end;
$$;

revoke all on function public.claim_device(text) from public, anon;
grant execute on function public.claim_device(text) to authenticated;
