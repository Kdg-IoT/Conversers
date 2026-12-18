-- Transcripts of recordings (docs/SPEC.md §2, §5).
--
-- One transcript per recording, written by the processing pipeline with the
-- service role (POST /api/process, the retry cron).
--
-- Access (CLAUDE.md rule 2): whoever can read a recording can read its
-- transcript. The policy reuses the recordings policies through a subquery,
-- so students, teachers and admins get exactly the same rights as there.
-- Nobody writes transcripts via the API yet; editing comes with the frontend
-- (milestone 6).

create table public.transcripts (
  id           uuid primary key default gen_random_uuid(),
  school_id    uuid not null,
  recording_id uuid not null unique,
  text         text not null,
  -- [{ "start": seconds, "end": seconds, "text": "..." }], when the provider returns them.
  segments     jsonb check (segments is null or jsonb_typeof(segments) = 'array'),
  provider     text not null,
  model        text not null,
  edited_at    timestamptz,
  edited_by    uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  foreign key (recording_id, school_id)
    references public.recordings (id, school_id) on delete cascade
);

create index transcripts_school_id_idx on public.transcripts (school_id);
create index transcripts_edited_by_idx on public.transcripts (edited_by);

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------

revoke all on table public.transcripts from anon, authenticated;
grant select on table public.transcripts to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.transcripts enable row level security;

create policy "transcripts: readable by whoever can read the recording"
  on public.transcripts for select
  to authenticated
  using (
    exists (select 1 from public.recordings r where r.id = recording_id)
  );
