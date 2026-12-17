-- Recordings uploaded by devices (docs/SPEC.md §1–3).
--
-- Lifecycle: pending_upload (device asked for an upload URL) → uploaded
-- (device confirmed the upload) → processing → done | failed (milestone 4).
--
-- Access (CLAUDE.md rule 2):
--   students : read their own recordings.
--   teachers : read recordings of students in classes they teach
--              (private.teacher_can_see_student).
--   admins   : read every recording in their school.
--   Nobody writes recordings via the API: the device API and the processing
--   pipeline run server-side with the service role.

create type public.recording_status as enum (
  'pending_upload', 'uploaded', 'processing', 'done', 'failed'
);

create table public.recordings (
  id                uuid primary key default gen_random_uuid(),
  school_id         uuid not null references public.schools (id) on delete restrict,
  user_id           uuid not null,
  device_id         uuid,
  -- Path in the private "recordings" bucket. Cleared when the audio is
  -- deleted after transcription (CLAUDE.md rule 6).
  storage_path      text unique,
  content_type      text not null,
  size_bytes        bigint check (size_bytes > 0),
  status            public.recording_status not null default 'pending_upload',
  detected_language text,
  duration_s        integer not null check (duration_s > 0),
  recorded_at       timestamptz not null,
  error             text,
  attempts          integer not null default 0 check (attempts >= 0),
  created_at        timestamptz not null default now(),
  unique (id, school_id),
  foreign key (user_id, school_id)
    references public.profiles (id, school_id) on delete cascade,
  -- Deleting a device keeps its recordings (only device_id is cleared).
  foreign key (device_id, school_id)
    references public.devices (id, school_id) on delete set null (device_id)
);

create index recordings_school_id_idx on public.recordings (school_id);
create index recordings_user_id_idx on public.recordings (user_id);
create index recordings_device_id_idx on public.recordings (device_id);
-- For the retry cron (milestone 4): only unfinished recordings.
create index recordings_unfinished_idx on public.recordings (status, created_at)
  where status <> 'done';

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------

revoke all on table public.recordings from anon, authenticated;
grant select on table public.recordings to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.recordings enable row level security;

create policy "recordings: students read their own"
  on public.recordings for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "recordings: teachers read recordings of their students"
  on public.recordings for select
  to authenticated
  using (
    (select private.current_user_role()) = 'teacher'
    and private.teacher_can_see_student(user_id)
  );

create policy "recordings: admins read recordings in their school"
  on public.recordings for select
  to authenticated
  using (
    (select private.current_user_role()) = 'admin'
    and school_id = (select private.current_school_id())
  );
