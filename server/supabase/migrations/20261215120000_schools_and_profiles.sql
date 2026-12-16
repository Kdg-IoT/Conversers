-- Tenancy core: schools, user profiles, and the helper functions RLS uses.
--
-- Access (docs/DECISIONS.md):
--   schools  : every user reads only their own school. No writes from the app.
--   profiles : users read their own profile; school admins read and edit
--              profiles in their school. (Teachers reading their students'
--              profiles is added with the class tables.)
--              Nobody inserts/deletes via the API: users come from the seed.

create type public.user_role as enum ('student', 'teacher', 'admin');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.schools (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (length(trim(name)) > 0),
  created_at timestamptz not null default now()
);

create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  school_id     uuid not null references public.schools (id) on delete restrict,
  role          public.user_role not null,
  -- Same rules as usernameSchema in src/lib/auth/schemas.ts.
  username      text not null unique
                check (username ~ '^[a-z0-9]([a-z0-9._-]*[a-z0-9])?$'
                       and length(username) between 3 and 32),
  full_name     text not null check (length(trim(full_name)) > 0),
  roomi_user_id text unique,
  created_at    timestamptz not null default now(),
  -- Target for composite foreign keys that keep child rows in the same school.
  unique (id, school_id)
);

create index profiles_school_id_idx on public.profiles (school_id);

-- ---------------------------------------------------------------------------
-- Helper functions (private schema: not exposed through the Data API)
--
-- SECURITY DEFINER so policies on profiles can look up the caller's profile
-- without recursing into the profiles policies themselves.
-- ---------------------------------------------------------------------------

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create function private.current_school_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select school_id from public.profiles where id = (select auth.uid());
$$;

create function private.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = (select auth.uid());
$$;

revoke all on function private.current_school_id() from public, anon;
revoke all on function private.current_user_role() from public, anon;
grant execute on function private.current_school_id() to authenticated;
grant execute on function private.current_user_role() to authenticated;

-- ---------------------------------------------------------------------------
-- Privileges: explicit, least privilege. anon gets nothing.
-- ---------------------------------------------------------------------------

revoke all on table public.schools from anon, authenticated;
revoke all on table public.profiles from anon, authenticated;

grant select on table public.schools to authenticated;
grant select on table public.profiles to authenticated;
-- id, school_id and username are never changed via the API
-- (username is tied to the login).
grant update (full_name, role, roomi_user_id) on table public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- (select fn()) wrappers let Postgres evaluate the helper once per query.
-- ---------------------------------------------------------------------------

alter table public.schools enable row level security;
alter table public.profiles enable row level security;

create policy "schools: read own school"
  on public.schools for select
  to authenticated
  using (id = (select private.current_school_id()));

create policy "profiles: read own profile"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()));

create policy "profiles: admins read profiles in their school"
  on public.profiles for select
  to authenticated
  using (
    (select private.current_user_role()) = 'admin'
    and school_id = (select private.current_school_id())
  );

create policy "profiles: admins update profiles in their school"
  on public.profiles for update
  to authenticated
  using (
    (select private.current_user_role()) = 'admin'
    and school_id = (select private.current_school_id())
  )
  with check (
    school_id = (select private.current_school_id())
  );
