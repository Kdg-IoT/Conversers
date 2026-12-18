-- Transcription language per user (docs/DECISIONS.md #35).
--
-- KDG AI (whisper-turbo) does not detect the language: without one it assumes
-- Dutch. So the pipeline sends the language of the recording's user, and
-- stores it in recordings.detected_language.
--
-- Access: users read it with their profile (existing select policies).
-- Admins change it for users in their school (existing admin update policy;
-- this adds the column grant). Users can't change their own: there is no
-- self-update policy on profiles, and one would also open full_name and role.

alter table public.profiles
  add column language text not null default 'nl'
    check (language in ('nl', 'fr', 'en'));

grant update (language) on table public.profiles to authenticated;
