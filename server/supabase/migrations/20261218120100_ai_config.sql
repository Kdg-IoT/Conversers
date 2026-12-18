-- Speech-to-text settings (docs/SPEC.md §5, CLAUDE.md rule 3).
--
-- Exactly one row is active; src/lib/transcription reads it to pick the
-- provider. Platform-wide, not per school (docs/DECISIONS.md #2), so there is
-- no school_id.
--
-- Secrets (CLAUDE.md rule 5): api_key_ref is the NAME of a server env var that
-- holds the key (for example KDG_AI_API_KEY), never the key itself. Only names
-- ending in _API_KEY are allowed, so the row can never point at another secret
-- such as the service-role key.
--
-- base_url and model may stay empty for the kdg provider: the server then uses
-- KDG_AI_BASE_URL and KDG_AI_MODEL from its environment.
--
-- Access: nobody reads or writes this table via the API. The pipeline uses the
-- service role; the admin panel for app admins comes in milestone 7.

create type public.ai_provider as enum ('kdg', 'vertex', 'openai_compatible');

create table public.ai_config (
  id          uuid primary key default gen_random_uuid(),
  active      boolean not null default false,
  provider    public.ai_provider not null,
  base_url    text check (base_url ~ '^https?://'),
  model       text check (length(trim(model)) > 0),
  api_key_ref text check (api_key_ref ~ '^[A-Z][A-Z0-9_]*_API_KEY$'),
  -- Provider-specific settings, e.g. { "response_format": "json", "timeout_ms": 120000 }.
  options     jsonb not null default '{}'::jsonb check (jsonb_typeof(options) = 'object'),
  updated_by  uuid references auth.users (id) on delete set null,
  updated_at  timestamptz not null default now()
);

-- At most one active row.
create unique index ai_config_one_active_idx on public.ai_config (active) where active;
create index ai_config_updated_by_idx on public.ai_config (updated_by);

revoke all on table public.ai_config from anon, authenticated;
alter table public.ai_config enable row level security;
-- No policies: only the service role touches this table.

-- Start with KDG AI; endpoint and model come from the server environment.
insert into public.ai_config (active, provider, api_key_ref)
values (true, 'kdg', 'KDG_AI_API_KEY');
