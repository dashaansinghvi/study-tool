-- VoiceBridge — usage-based billing tables.
-- Idempotent. Apply via Supabase SQL Editor after 0002_notion_oauth.sql.
--
-- Pricing model: 2 free minutes per account, then $0.38/minute. Card is
-- collected via Stripe Checkout (subscription mode) post-free-trial. Usage
-- is recorded locally in usage_events; the reporter script ships totals to
-- Stripe before invoice finalization. See docs/billing.md.

-- ── billing_profiles ─────────────────────────────────────────────────
-- One row per Supabase user, auto-created on first read by the server.
-- Tracks the user's Stripe customer/subscription pointer and a tiny bit of
-- subscription state used by canCreateRun() to decide whether to block.
create table if not exists public.billing_profiles (
  user_id                      uuid primary key references auth.users(id) on delete cascade,
  stripe_customer_id           text unique,
  stripe_subscription_id       text unique,
  billing_mode                 text not null default 'free_trial' check (billing_mode in ('free_trial','payg')),
  subscription_status          text,
  current_period_start         timestamptz,
  current_period_end           timestamptz,
  first_successful_invoice_at  timestamptz,
  created_at                   timestamptz not null default now(),
  updated_at                   timestamptz not null default now()
);

create index if not exists billing_profiles_stripe_customer_id_idx
  on public.billing_profiles(stripe_customer_id);
create index if not exists billing_profiles_stripe_subscription_id_idx
  on public.billing_profiles(stripe_subscription_id);

alter table public.billing_profiles enable row level security;

-- Owners can read their own row. Writes happen server-side via the service
-- role (no owner INSERT/UPDATE policy is intentionally defined — a leaked
-- anon key cannot flip billing_mode or subscription_status).
drop policy if exists "owner read billing_profiles" on public.billing_profiles;
create policy "owner read billing_profiles"
  on public.billing_profiles for select using (user_id = auth.uid());

drop trigger if exists trg_billing_profiles_updated_at on public.billing_profiles;
create trigger trg_billing_profiles_updated_at
  before update on public.billing_profiles
  for each row execute procedure public.set_updated_at();

-- ── usage_events ─────────────────────────────────────────────────────
-- One row per billable note creation. Append-only from the app's perspective;
-- the reporter script flips billable_minutes_reported / stripe_usage_record_id
-- after shipping to Stripe (service role). Owner SELECT is open via RLS so
-- the UI can render usage; INSERT/UPDATE/DELETE require service role.
create table if not exists public.usage_events (
  id                         uuid primary key default gen_random_uuid(),
  user_id                    uuid not null references auth.users(id) on delete cascade,
  note_id                    uuid references public.notes(id) on delete set null,
  source                     text not null default 'voicebridge',
  seconds_used               integer not null check (seconds_used > 0),
  billable_minutes           integer not null check (billable_minutes > 0),
  free_seconds_applied       integer not null default 0 check (free_seconds_applied >= 0),
  billable_minutes_reported  integer not null default 0 check (billable_minutes_reported >= 0),
  stripe_usage_record_id     text,
  usage_month                text not null,
  counted_at                 timestamptz not null default now(),
  metadata                   jsonb not null default '{}'::jsonb
);

create index if not exists usage_events_user_month_idx
  on public.usage_events(user_id, usage_month);
create index if not exists usage_events_user_counted_idx
  on public.usage_events(user_id, counted_at desc);

alter table public.usage_events enable row level security;

drop policy if exists "owner read usage_events" on public.usage_events;
create policy "owner read usage_events"
  on public.usage_events for select using (user_id = auth.uid());
