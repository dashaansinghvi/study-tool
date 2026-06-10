-- VoiceBridge — Notion OAuth + export modes.
-- Idempotent. Apply via Supabase SQL Editor after 0001_init.sql.

-- ── connected_accounts ───────────────────────────────────────────────
-- Per-user OAuth credentials for an external provider. Tokens are stored
-- encrypted (AES-256-GCM) via lib/integration-crypto.ts; the raw text is
-- never accepted from a normal client.
create table if not exists public.connected_accounts (
  id                       uuid primary key default gen_random_uuid(),
  user_id                  uuid not null references auth.users(id) on delete cascade,
  provider                 text not null check (provider in ('notion')),
  access_token_encrypted   text not null,
  refresh_token_encrypted  text,
  token_type               text,
  bot_id                   text,
  workspace_id             text,
  workspace_name           text,
  workspace_icon           text,
  owner                    jsonb,
  duplicated_template_id   text,
  raw                      jsonb,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  unique (user_id, provider, workspace_id)
);

create index if not exists connected_accounts_user_provider_idx
  on public.connected_accounts(user_id, provider);

alter table public.connected_accounts enable row level security;

-- Read + delete are owner-only via RLS. Insert/update of encrypted token
-- columns happens through the server using the service role; we deliberately
-- omit owner INSERT/UPDATE policies so a leaked anon key cannot write tokens.
drop policy if exists "owner read connected_accounts"   on public.connected_accounts;
drop policy if exists "owner delete connected_accounts" on public.connected_accounts;

create policy "owner read connected_accounts"
  on public.connected_accounts for select using (user_id = auth.uid());
create policy "owner delete connected_accounts"
  on public.connected_accounts for delete using (user_id = auth.uid());

drop trigger if exists trg_connected_accounts_updated_at on public.connected_accounts;
create trigger trg_connected_accounts_updated_at
  before update on public.connected_accounts
  for each row execute procedure public.set_updated_at();

-- ── oauth_states ─────────────────────────────────────────────────────
-- Short-lived CSRF state for the OAuth start → callback handshake.
-- Server routes use the service role to insert/consume rows. Clients have no
-- direct policies; the row is keyed by an unguessable random `state`.
create table if not exists public.oauth_states (
  state           text primary key,
  user_id         uuid not null references auth.users(id) on delete cascade,
  provider        text not null check (provider in ('notion')),
  redirect_after  text,
  expires_at      timestamptz not null,
  consumed_at     timestamptz,
  created_at      timestamptz not null default now()
);

create index if not exists oauth_states_user_idx on public.oauth_states(user_id);
create index if not exists oauth_states_expires_idx on public.oauth_states(expires_at);

alter table public.oauth_states enable row level security;
-- No policies => only service role can read/write. Intentional.

-- ── destinations: export mode + connected account link ───────────────
alter table public.destinations
  add column if not exists connected_account_id uuid
    references public.connected_accounts(id) on delete set null;

alter table public.destinations
  add column if not exists default_export_mode text not null default 'create_new';

do $$ begin
  alter table public.destinations
    add constraint destinations_default_export_mode_check
    check (default_export_mode in ('create_new','append'));
exception when duplicate_object then null;
end $$;

create index if not exists destinations_connected_account_idx
  on public.destinations(connected_account_id);

-- ── exports: per-export mode ─────────────────────────────────────────
alter table public.exports
  add column if not exists export_mode text not null default 'create_new';

do $$ begin
  alter table public.exports
    add constraint exports_export_mode_check
    check (export_mode in ('create_new','append'));
exception when duplicate_object then null;
end $$;
