-- Claiming recordings for transcription (docs/SPEC.md §1 steps 5-7).
--
-- POST /api/process, the upload's completion and the retry cron can all try to
-- process the same recording. claim_recording_for_processing() moves it to
-- 'processing' in one atomic UPDATE, so only one of them gets it.
--
-- A recording can be claimed when it still has its audio, has attempts left,
-- and is:
--   uploaded                     : waiting for its first run
--   failed                       : the previous run failed
--   processing for too long      : the previous run died halfway (timeout, crash)
--
-- Access: service role only (the pipeline). Users never call it.

alter table public.recordings add column processing_started_at timestamptz;

create function public.claim_recording_for_processing(
  p_recording_id  uuid,
  p_max_attempts  integer,
  p_stale_after_s integer
)
returns setof public.recordings
language sql
volatile
security invoker
set search_path = ''
as $$
  update public.recordings
  set status = 'processing',
      attempts = attempts + 1,
      processing_started_at = now(),
      error = null
  where id = p_recording_id
    and storage_path is not null
    and attempts < p_max_attempts
    and (
      status in ('uploaded', 'failed')
      or (status = 'processing'
          and processing_started_at < now() - make_interval(secs => p_stale_after_s))
    )
  returning *;
$$;

revoke all on function public.claim_recording_for_processing(uuid, integer, integer)
  from public, anon, authenticated;
grant execute on function public.claim_recording_for_processing(uuid, integer, integer)
  to service_role;
