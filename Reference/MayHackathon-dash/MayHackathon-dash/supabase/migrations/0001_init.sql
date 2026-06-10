-- VoiceBridge initial schema (idempotent — safe to re-run).
-- Apply via Supabase SQL Editor against project efofjmsknrxkbcmhhssn.

-- ── prerequisites ────────────────────────────────────────────────────
create extension if not exists pgcrypto;

-- ── profiles ─────────────────────────────────────────────────────────
create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  onboarded_at timestamptz,
  plan         text not null default 'free' check (plan in ('free','pro')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "owner read profile"   on public.profiles;
drop policy if exists "owner update profile" on public.profiles;
drop policy if exists "owner insert profile" on public.profiles;

create policy "owner read profile"   on public.profiles for select using (id = auth.uid());
create policy "owner update profile" on public.profiles for update using (id = auth.uid());
create policy "owner insert profile" on public.profiles for insert with check (id = auth.uid());

-- ── sessions ─────────────────────────────────────────────────────────
create table if not exists public.sessions (
  id                       uuid primary key default gen_random_uuid(),
  user_id                  uuid not null references auth.users(id) on delete cascade,
  source                   text not null check (source in ('toughtongue','manual_paste','webhook')),
  external_session_id      text,
  scenario_id              text,
  transcript               text not null,
  language                 text,
  transcript_confidence    numeric,
  duration_seconds         integer,
  raw                      jsonb,
  created_at               timestamptz not null default now()
);

create index if not exists sessions_user_created_idx on public.sessions(user_id, created_at desc);

alter table public.sessions enable row level security;

drop policy if exists "owner read sessions"   on public.sessions;
drop policy if exists "owner insert sessions" on public.sessions;
drop policy if exists "owner update sessions" on public.sessions;
drop policy if exists "owner delete sessions" on public.sessions;

create policy "owner read sessions"   on public.sessions for select using (user_id = auth.uid());
create policy "owner insert sessions" on public.sessions for insert with check (user_id = auth.uid());
create policy "owner update sessions" on public.sessions for update using (user_id = auth.uid());
create policy "owner delete sessions" on public.sessions for delete using (user_id = auth.uid());

-- ── notes ────────────────────────────────────────────────────────────
create table if not exists public.notes (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users(id) on delete cascade,
  session_id          uuid not null unique references public.sessions(id) on delete cascade,
  title               text not null default 'Untitled note',
  summary             text not null default '',
  content_markdown    text not null default '',
  note_type           text not null default 'other' check (note_type in ('idea','task','journal','meeting','other')),
  tasks               jsonb not null default '[]'::jsonb,
  action_candidates   jsonb not null default '[]'::jsonb,
  status              text not null default 'draft' check (status in ('draft','processing','processed','error')),
  processing_error    text,
  model               text,
  processed_at        timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists notes_user_created_idx on public.notes(user_id, created_at desc);

alter table public.notes enable row level security;

drop policy if exists "owner read notes"   on public.notes;
drop policy if exists "owner insert notes" on public.notes;
drop policy if exists "owner update notes" on public.notes;
drop policy if exists "owner delete notes" on public.notes;

create policy "owner read notes"   on public.notes for select using (user_id = auth.uid());
create policy "owner insert notes" on public.notes for insert with check (user_id = auth.uid());
create policy "owner update notes" on public.notes for update using (user_id = auth.uid());
create policy "owner delete notes" on public.notes for delete using (user_id = auth.uid());

-- ── destinations ─────────────────────────────────────────────────────
create table if not exists public.destinations (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users(id) on delete cascade,
  provider          text not null default 'notion' check (provider in ('notion')),
  name              text not null,
  destination_type  text not null default 'page' check (destination_type in ('page','database')),
  external_id       text not null,
  is_default        boolean not null default false,
  settings          jsonb not null default '{}'::jsonb,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists destinations_user_provider_idx on public.destinations(user_id, provider);
create index if not exists destinations_user_default_idx  on public.destinations(user_id, is_default);
create unique index if not exists destinations_one_default_per_provider
  on public.destinations(user_id, provider) where is_default = true;

alter table public.destinations enable row level security;

drop policy if exists "owner read destinations"   on public.destinations;
drop policy if exists "owner insert destinations" on public.destinations;
drop policy if exists "owner update destinations" on public.destinations;
drop policy if exists "owner delete destinations" on public.destinations;

create policy "owner read destinations"   on public.destinations for select using (user_id = auth.uid());
create policy "owner insert destinations" on public.destinations for insert with check (user_id = auth.uid());
create policy "owner update destinations" on public.destinations for update using (user_id = auth.uid());
create policy "owner delete destinations" on public.destinations for delete using (user_id = auth.uid());

-- ── integrations (lean — OAuth deferred post-hackathon) ──────────────
create table if not exists public.integrations (
  id                       uuid primary key default gen_random_uuid(),
  user_id                  uuid not null references auth.users(id) on delete cascade,
  provider                 text not null check (provider in ('notion')),
  access_token_encrypted   text,
  workspace_id             text,
  workspace_name           text,
  status                   text not null default 'active',
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

alter table public.integrations enable row level security;

drop policy if exists "owner read integrations"   on public.integrations;
drop policy if exists "owner insert integrations" on public.integrations;
drop policy if exists "owner update integrations" on public.integrations;
drop policy if exists "owner delete integrations" on public.integrations;

create policy "owner read integrations"   on public.integrations for select using (user_id = auth.uid());
create policy "owner insert integrations" on public.integrations for insert with check (user_id = auth.uid());
create policy "owner update integrations" on public.integrations for update using (user_id = auth.uid());
create policy "owner delete integrations" on public.integrations for delete using (user_id = auth.uid());

-- ── exports ──────────────────────────────────────────────────────────
create table if not exists public.exports (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  note_id         uuid not null references public.notes(id) on delete cascade,
  destination_id  uuid references public.destinations(id) on delete set null,
  provider        text not null default 'notion' check (provider in ('notion')),
  status          text not null default 'pending' check (status in ('pending','exporting','exported','demo_preview','error')),
  demo_mode       boolean not null default false,
  external_url    text,
  external_id     text,
  payload         jsonb,
  error           text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (note_id, provider)
);

create index if not exists exports_user_note_idx on public.exports(user_id, note_id);

alter table public.exports enable row level security;

drop policy if exists "owner read exports"   on public.exports;
drop policy if exists "owner insert exports" on public.exports;
drop policy if exists "owner update exports" on public.exports;
drop policy if exists "owner delete exports" on public.exports;

create policy "owner read exports"   on public.exports for select using (user_id = auth.uid());
create policy "owner insert exports" on public.exports for insert with check (user_id = auth.uid());
create policy "owner update exports" on public.exports for update using (user_id = auth.uid());
create policy "owner delete exports" on public.exports for delete using (user_id = auth.uid());

-- ── updated_at trigger function + triggers ───────────────────────────
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at      on public.profiles;
drop trigger if exists trg_notes_updated_at         on public.notes;
drop trigger if exists trg_destinations_updated_at  on public.destinations;
drop trigger if exists trg_integrations_updated_at  on public.integrations;
drop trigger if exists trg_exports_updated_at       on public.exports;

create trigger trg_profiles_updated_at     before update on public.profiles     for each row execute procedure public.set_updated_at();
create trigger trg_notes_updated_at        before update on public.notes        for each row execute procedure public.set_updated_at();
create trigger trg_destinations_updated_at before update on public.destinations for each row execute procedure public.set_updated_at();
create trigger trg_integrations_updated_at before update on public.integrations for each row execute procedure public.set_updated_at();
create trigger trg_exports_updated_at      before update on public.exports      for each row execute procedure public.set_updated_at();

-- ── handle_new_user — auto-create profile row on signup ──────────────
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
