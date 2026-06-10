# VoiceBridge — Billing

Subscription: **2 free minutes per account** to try, then **VoiceBridge Pro
at $12/month** with **200 voice minutes/month fair-use**, billed through
Stripe Checkout. Cancel anytime.

> Internal note: `lib/billing.ts` still exposes a per-minute rate
> (`PRICE_CENTS_PER_MINUTE`, defaults to `38`) which is used by the legacy
> usage-reporting script. It is **not** surfaced anywhere in the customer
> UI today — the only public price is `$12/month`. Don't reintroduce
> "$0.38/minute" or "pay-as-you-go" copy on any user-facing surface.

## What counts as a billable run

A run is recorded when VoiceBridge successfully creates a note from one of
two routes:

- `POST /api/voicebridge/intake` — ToughTongue webhook → demo user
- `POST /api/sessions/ingest`    — `source='manual_paste'` or `'toughtongue'`

The following do **not** count:

- Webhook calls rejected by `x-voicebridge-secret`.
- Payloads that fail zod validation (no row inserted).
- Re-processing of an existing note (`POST /api/notes/[id]/process`).
- Manual exports (`POST /api/notes/[id]/export`).

### Seconds vs minutes

`lib/billing.ts` estimates seconds per run using, in order:

1. A `duration_seconds` / `durationSeconds` / `duration_ms` / `durationMs` /
   `audio_duration_seconds` field on the raw payload, if present.
2. Otherwise: words-in-transcript × (60 / ~155 wpm), clamped to 15s–3600s.
3. Otherwise: 120s for ToughTongue, 30s for manual-paste (the spec default —
   ToughTongue does not currently include duration in the webhook body).

Seconds are rounded **up** to the nearest minute for tracking
(`Math.ceil(seconds / 60)`). The minute count is what fair-use compares
against — `PRO_FAIR_USE_MINUTES` (defaults to `200`).

## Enforcement flag (read this first)

```
BILLING_ENFORCEMENT=on    # only this exact value enables 402 responses
BILLING_ENFORCEMENT=off   # default — usage tracked, no blocking
```

When the flag is anything other than `on`:

- Usage is still recorded in `usage_events`.
- The billing UI still renders correctly.
- `canCreateRun` returns `allowed: true` no matter what.
- `/api/voicebridge/intake` and `/api/sessions/ingest` never return 402.
- The demo keeps working without a Stripe account.

**Do not flip `BILLING_ENFORCEMENT=on` until Stripe is configured AND you've
verified with `scripts/smoke-billing.mjs` and a real test-mode checkout.**

## Schema

Two tables, both `service-role-only writes`:

- `billing_profiles` — per-user Stripe pointer + subscription state. RLS
  owner-SELECT only.
- `usage_events` — append-only per-note billable seconds and Stripe
  reporting state. RLS owner-SELECT only.

See `supabase/migrations/0003_billing.sql`.

## Operator setup (one-time)

### 1. Apply the migration

Paste `supabase/migrations/0003_billing.sql` into the Supabase SQL Editor
and run. Verify:

```sql
select tablename from pg_tables
where schemaname = 'public'
  and tablename in ('billing_profiles', 'usage_events');
```

### 2. Create the Stripe product

Stripe Dashboard → **Products → + Add product**:

- Name: `VoiceBridge Pro`
- Pricing model: **Standard pricing** → **Recurring** → **Flat amount**
- Unit amount: **$12.00**
- Billing period: **Monthly**

Save. Copy the **Price ID** (`price_…`) → that's `STRIPE_PAYG_PRICE_ID`.
(The env name is legacy from the old pay-as-you-go pricing; the value can
point at any active recurring price.)

### 3. Vercel env vars

In **Settings → Environment Variables** (Production + Preview):

| Var | Value |
|---|---|
| `STRIPE_SECRET_KEY` | `sk_live_…` (or `sk_test_…` in test mode) |
| `STRIPE_PAYG_PRICE_ID` | `price_…` from step 2 (the VoiceBridge Pro price) |
| `STRIPE_WEBHOOK_SECRET` | from the webhook endpoint you create in step 4 |
| `BILLING_ENFORCEMENT` | **leave off** until step 5 |

Optional copy/threshold knobs (defaults shown):

| Var | Default | Effect |
|---|---|---|
| `VOICEBRIDGE_PRO_MONTHLY_PRICE_USD` | `12` | Public price shown in /app/billing + landing |
| `VOICEBRIDGE_PRO_FAIR_USE_MINUTES` | `200` | Fair-use allowance shown in usage card and Record banner |
| `FREE_TRIAL_SECONDS` | `120` | Lifetime free trial seconds per account |
| `PRICE_CENTS_PER_MINUTE` | `38` | **Internal** — used only by `scripts/report-stripe-usage.mjs` analytics; not shown in UI |
| `NEW_ACCOUNT_PAID_MINUTE_CAP` | `30` | Per-month cap until first successful invoice |
| `APP_TIMEZONE` | `America/Costa_Rica` | Used to bucket `usage_events` |

### 4. Webhook endpoint

Stripe Dashboard → **Developers → Webhooks → + Add endpoint**:

- URL: `https://www.voicebridgeai.xyz/api/billing/webhook`
- Events:
  - `checkout.session.completed`
  - `customer.subscription.created`
  - `customer.subscription.updated`
  - `customer.subscription.deleted`
  - `invoice.payment_succeeded`
  - `invoice.payment_failed`

> If you still have the old Vercel preview domain wired
> (`https://voicebridge-demo.vercel.app/api/billing/webhook`), keep it as a
> dev/testing-only fallback. The production webhook should be the
> `voicebridgeai.xyz` URL above.

Copy the **Signing secret** (`whsec_…`) → `STRIPE_WEBHOOK_SECRET` on Vercel.

### 5. Test-mode dry-run before flipping enforcement on

With Vercel still on `BILLING_ENFORCEMENT=off`:

1. `node scripts/smoke-billing.mjs` against the deployment → all 4 checks
   should pass.
2. Sign in to the deployed app, visit `/app/billing`, click
   **Subscribe to VoiceBridge Pro**. Use a Stripe test card
   (`4242 4242 4242 4242`, any future expiry, any CVC). Verify you land
   back at `/app/billing?checkout=success`.
3. In Supabase → `billing_profiles`, your row's `stripe_customer_id`,
   `stripe_subscription_id`, `billing_mode='payg'`, and
   `subscription_status='active'` should be populated.
4. Trigger a webhook from the Stripe CLI or Dashboard for
   `invoice.payment_succeeded` → confirm `first_successful_invoice_at`
   gets set.

Only after all four pass should you set `BILLING_ENFORCEMENT=on` and
redeploy.

### 6. Usage reporting

`billing_mode='payg'` was the original metered model. Today the
subscription is a flat $12/month so there's no per-period usage to push.
`scripts/report-stripe-usage.mjs` is retained for analytics but is **not**
required to run on a cron. If you bring back per-minute pricing in the
future, re-enable the cron and document the change here.

## Free trial

`FREE_TRIAL_SECONDS=120` seconds, lifetime per account. Allocated greedily:
each run pulls from the remaining free balance first, and only the overflow
counts against fair-use. Already-allocated free seconds are visible via
`usage_events.free_seconds_applied`.

## Fair-use allowance

Pro subscribers get `PRO_FAIR_USE_MINUTES=200` voice minutes per calendar
month (bucketed by `APP_TIMEZONE`). The UI surfaces this on
`/app/billing` and `/app/record`. Soft enforcement only today — overages
do not block runs unless you also wire up a stricter check in
`canCreateRun`.

## New-account cap

Until `billing_profiles.first_successful_invoice_at` is set (i.e. the
user's first monthly invoice has been paid), paid usage is capped at
`NEW_ACCOUNT_PAID_MINUTE_CAP=30` minutes/month. After that first paid
invoice, the cap lifts.

This is enforced only when `BILLING_ENFORCEMENT=on`. With enforcement off,
the cap is informational only.

## Known limitations

- **No proration**, no annual discount, no committed plans.
- **No daily quotas** or rate limiting separate from billing.
- **Fair-use is informational**; we do not currently block at the 200-min
  boundary even with enforcement on.
- **`duration_seconds` not present** in the ToughTongue webhook today; we
  default to 120s. Wire the real duration through when the webhook adds it.
- **Coupons, teams, taxes UI, invoice history UI, multi-currency** are out
  of scope for this MVP.
