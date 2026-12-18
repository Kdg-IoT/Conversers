-- Private storage bucket for recording audio.
--
-- Devices upload with a signed upload URL from POST /api/device/uploads;
-- the server reads and deletes with the service role. There are deliberately
-- no storage.objects policies for this bucket, so no logged-in user or anon
-- client can list, read, write or delete audio through the Storage API.
--
-- Limits: WAV only (16 kHz, 16-bit mono = 32 000 bytes/s). 30 MiB leaves room
-- for the assumed 15-minute maximum (28.8 MB + header); see docs/SPEC.md §1.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recordings', 'recordings', false, 31457280, array['audio/wav', 'audio/x-wav'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
