import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseAdminClient } from './supabase/admin';

// Subscription billing core. Two tables:
//   - billing_profiles : per-user Stripe pointer + subscription state
//   - usage_events     : append-only per-note billable seconds + reporting state
//
// Public plan (defaults; env-overridable):
//   FREE_TRIAL_SECONDS               = 120  → 2 free minutes per account, lifetime
//   PRO_MONTHLY_PRICE_USD            = 12   → VoiceBridge Pro $12/month
//   PRO_FAIR_USE_MINUTES             = 200  → 200 voice minutes/month fair-use
//
// Internal accounting (not surfaced in customer UI):
//   PRICE_CENTS_PER_MINUTE      = 38   → legacy per-minute rate kept for usage
//                                        analytics and Stripe usage reporting
//   NEW_ACCOUNT_PAID_MINUTE_CAP = 30   → cap until first successful invoice
//
// Critical safety rule (see docs/billing.md):
//   BILLING_ENFORCEMENT must be "on" to actually block calls. Anything else
//   → status reads still work, usage is still recorded, but routes never
//   return 402. This keeps the demo working until Stripe is wired.

export const FREE_TRIAL_SECONDS = parseIntEnv(process.env.FREE_TRIAL_SECONDS, 120);
export const PRO_MONTHLY_PRICE_USD = parseIntEnv(
  process.env.VOICEBRIDGE_PRO_MONTHLY_PRICE_USD,
  12,
);
export const PRO_FAIR_USE_MINUTES = parseIntEnv(
  process.env.VOICEBRIDGE_PRO_FAIR_USE_MINUTES,
  200,
);
export const PRICE_CENTS_PER_MINUTE = parseIntEnv(process.env.PRICE_CENTS_PER_MINUTE, 38);
export const NEW_ACCOUNT_PAID_MINUTE_CAP = parseIntEnv(
  process.env.NEW_ACCOUNT_PAID_MINUTE_CAP,
  30,
);
export const APP_TIMEZONE = process.env.APP_TIMEZONE ?? 'America/Costa_Rica';

function parseIntEnv(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const n = parseInt(raw, 10);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return n;
}

export function isEnforcementEnabled(): boolean {
  return (process.env.BILLING_ENFORCEMENT ?? '').trim().toLowerCase() === 'on';
}

export type BillingMode = 'free_trial' | 'payg';

export type BillingProfile = {
  user_id: string;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  billing_mode: BillingMode;
  subscription_status: string | null;
  current_period_start: string | null;
  current_period_end: string | null;
  first_successful_invoice_at: string | null;
  created_at: string;
  updated_at: string;
};

/** Idempotent: insert-on-conflict-do-nothing, then return the row. */
export async function getOrCreateBillingProfile(userId: string): Promise<BillingProfile> {
  const admin = createSupabaseAdminClient();
  // Try a read first to avoid an unnecessary upsert in the common case.
  const { data: existingData } = await admin
    .from('billing_profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  const existing = existingData as BillingProfile | null;
  if (existing) return existing;

  const { data: insertedData, error } = await admin
    .from('billing_profiles')
    .insert({ user_id: userId })
    .select('*')
    .single();
  const inserted = insertedData as BillingProfile | null;
  if (error) {
    // Race: another writer beat us — re-read.
    const { data: againData, error: againError } = await admin
      .from('billing_profiles')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();
    const again = againData as BillingProfile | null;
    if (againError || !again) {
      throw new Error(`Failed to load billing profile: ${error.message}`);
    }
    return again;
  }
  if (!inserted) {
    throw new Error('Failed to create billing profile (no row returned).');
  }
  return inserted;
}

/** `YYYY-MM` for the given date in APP_TIMEZONE. */
export function getUsageMonth(date: Date = new Date()): string {
  // Intl gives us a stable zoned `en-CA` short date — easiest path to YYYY-MM
  // without pulling in a date library.
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
  });
  const parts = fmt.formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value ?? '0000';
  const m = parts.find((p) => p.type === 'month')?.value ?? '00';
  return `${y}-${m}`;
}

/**
 * Best-effort seconds estimate for a billable run. ToughTongue webhooks
 * don't carry a duration today; the contract is to default to 120s. Manual
 * paste gets a rough estimate from transcript word count.
 */
export function estimateSecondsUsed(opts: {
  source: 'voicebridge' | 'manual_paste' | 'toughtongue';
  transcript?: string | null;
  raw?: Record<string, unknown> | null;
}): number {
  // Look for a duration the upstream may have included; honour it if sensible.
  const raw = opts.raw ?? {};
  const candidates = [
    raw.duration_seconds,
    raw.durationSeconds,
    raw.duration_ms,
    raw.durationMs,
    raw.audio_duration_seconds,
  ];
  for (const c of candidates) {
    if (typeof c === 'number' && Number.isFinite(c) && c > 0) {
      const seconds = c > 600 && c < 60_000 ? c / 1000 : c; // ms → s heuristic
      return clampSeconds(Math.round(seconds));
    }
  }

  const text = opts.transcript?.trim() ?? '';
  if (text.length === 0) {
    // No transcript and no duration: webhook intake defaults to 120s, manual
    // paste gets a small default so we never record 0.
    return opts.source === 'manual_paste' ? 30 : 120;
  }

  // ~155 words/minute is conversational speech. Round up; clamp.
  const words = text.split(/\s+/).filter(Boolean).length;
  const seconds = Math.max(15, Math.ceil((words / 155) * 60));
  return clampSeconds(seconds);
}

function clampSeconds(s: number): number {
  if (s < 1) return 1;
  if (s > 3600) return 3600; // hard cap a single run at 1h
  return s;
}

/** Ceiling division s/60 with minimum 1. */
export function roundBillableMinutes(seconds: number): number {
  if (seconds <= 0) return 1;
  return Math.max(1, Math.ceil(seconds / 60));
}

export type UsageStatus = {
  enforcementEnabled: boolean;
  freeSecondsRemaining: number;
  usedSecondsTotal: number;
  usedMinutesThisMonth: number;
  paidMinutesThisMonth: number;
  estimatedChargeCentsThisMonth: number;
  priceCentsPerMinute: number;
  billingMode: BillingMode;
  subscriptionStatus: string | null;
  currentPeriodEnd: string | null;
  hasPaymentMethod: boolean;
  cardRequired: boolean;
};

/** Aggregated view of the user's billing state — used by /api/billing/status and UI. */
export async function getUsageStatus(userId: string): Promise<UsageStatus> {
  const admin = createSupabaseAdminClient();
  const profile = await getOrCreateBillingProfile(userId);
  const month = getUsageMonth();

  // Lifetime free seconds applied — caps at FREE_TRIAL_SECONDS.
  const { data: lifetime, error: lifetimeError } = await admin
    .from('usage_events')
    .select('free_seconds_applied, billable_minutes, seconds_used, usage_month')
    .eq('user_id', userId);

  let freeSecondsApplied = 0;
  let usedSecondsTotal = 0;
  let usedMinutesThisMonth = 0;
  let paidMinutesThisMonth = 0;

  if (!lifetimeError && lifetime) {
    for (const row of lifetime) {
      freeSecondsApplied += row.free_seconds_applied ?? 0;
      usedSecondsTotal += row.seconds_used ?? 0;
      if (row.usage_month === month) {
        usedMinutesThisMonth += row.billable_minutes ?? 0;
        const paidThisRow =
          (row.billable_minutes ?? 0) -
          Math.ceil((row.free_seconds_applied ?? 0) / 60);
        if (paidThisRow > 0) paidMinutesThisMonth += paidThisRow;
      }
    }
  }

  const freeSecondsRemaining = Math.max(0, FREE_TRIAL_SECONDS - freeSecondsApplied);
  const estimatedChargeCentsThisMonth =
    Math.max(0, paidMinutesThisMonth) * PRICE_CENTS_PER_MINUTE;

  const subscriptionActive =
    profile.billing_mode === 'payg' &&
    !!profile.subscription_status &&
    ['active', 'trialing', 'past_due'].includes(profile.subscription_status);
  const hasPaymentMethod = !!profile.stripe_customer_id && subscriptionActive;

  const cardRequired =
    freeSecondsRemaining === 0 && !subscriptionActive;

  return {
    enforcementEnabled: isEnforcementEnabled(),
    freeSecondsRemaining,
    usedSecondsTotal,
    usedMinutesThisMonth,
    paidMinutesThisMonth,
    estimatedChargeCentsThisMonth,
    priceCentsPerMinute: PRICE_CENTS_PER_MINUTE,
    billingMode: profile.billing_mode,
    subscriptionStatus: profile.subscription_status,
    currentPeriodEnd: profile.current_period_end,
    hasPaymentMethod,
    cardRequired,
  };
}

export type AllowReason =
  | 'card_required'
  | 'paid_usage_cap_reached'
  | 'subscription_inactive';

export type CanCreateRunResult = {
  allowed: boolean;
  enforcementEnabled: boolean;
  reason: AllowReason | null;
  freeSecondsRemaining: number;
  usedSecondsTotal: number;
  usedMinutesThisMonth: number;
  paidMinutesThisMonth: number;
  estimatedChargeCentsThisMonth: number;
  priceCentsPerMinute: number;
  billingMode: BillingMode;
  subscriptionStatus: string | null;
  estimatedSeconds: number;
  estimatedBillableMinutes: number;
};

/**
 * Decide whether `userId` can submit a run estimated at `estimatedSeconds`.
 * When enforcement is off, `allowed` is always true (the reason is still
 * surfaced so the UI can render the right banner / warning).
 */
export async function canCreateRun(
  userId: string,
  estimatedSeconds: number,
): Promise<CanCreateRunResult> {
  const status = await getUsageStatus(userId);
  const estimatedBillableMinutes = roundBillableMinutes(estimatedSeconds);

  let reason: AllowReason | null = null;

  // Will this run consume more than the remaining free trial? Then we need
  // a working subscription unless enforcement is off.
  const willExceedFree =
    status.freeSecondsRemaining < estimatedSeconds || status.freeSecondsRemaining === 0;

  if (willExceedFree) {
    if (status.billingMode !== 'payg' || !status.hasPaymentMethod) {
      reason = 'card_required';
    } else if (status.subscriptionStatus && status.subscriptionStatus !== 'active' && status.subscriptionStatus !== 'trialing') {
      reason = 'subscription_inactive';
    } else {
      // payg active — apply new-account cap until first successful invoice.
      const profile = await getOrCreateBillingProfile(userId);
      const isNewAccount = !profile.first_successful_invoice_at;
      const projectedPaid = status.paidMinutesThisMonth + estimatedBillableMinutes;
      if (isNewAccount && projectedPaid > NEW_ACCOUNT_PAID_MINUTE_CAP) {
        reason = 'paid_usage_cap_reached';
      }
    }
  }

  const enforcementEnabled = status.enforcementEnabled;
  const allowed = !enforcementEnabled || reason === null;

  return {
    allowed,
    enforcementEnabled,
    reason,
    freeSecondsRemaining: status.freeSecondsRemaining,
    usedSecondsTotal: status.usedSecondsTotal,
    usedMinutesThisMonth: status.usedMinutesThisMonth,
    paidMinutesThisMonth: status.paidMinutesThisMonth,
    estimatedChargeCentsThisMonth: status.estimatedChargeCentsThisMonth,
    priceCentsPerMinute: status.priceCentsPerMinute,
    billingMode: status.billingMode,
    subscriptionStatus: status.subscriptionStatus,
    estimatedSeconds,
    estimatedBillableMinutes,
  };
}

/**
 * Append a usage_event row for a freshly created note. Idempotent enough for
 * the call sites: callers MUST only call this once per note. Failures are
 * swallowed by the caller (we never fail note creation on a billing write).
 *
 * Allocates free trial seconds first, then everything above the per-account
 * free cap becomes billable_minutes.
 */
export async function recordUsageForNote(opts: {
  userId: string;
  noteId: string | null;
  source: 'voicebridge' | 'manual_paste' | 'toughtongue';
  transcript?: string | null;
  raw?: Record<string, unknown> | null;
  supabaseAdmin?: SupabaseClient;
}): Promise<{
  secondsUsed: number;
  billableMinutes: number;
  freeSecondsApplied: number;
}> {
  const admin = opts.supabaseAdmin ?? createSupabaseAdminClient();
  const secondsUsed = estimateSecondsUsed({
    source: opts.source,
    transcript: opts.transcript,
    raw: opts.raw,
  });
  const billableMinutes = roundBillableMinutes(secondsUsed);

  // How much free trial is still available for this user, lifetime?
  const { data: prior } = await admin
    .from('usage_events')
    .select('free_seconds_applied')
    .eq('user_id', opts.userId);
  const priorFree = (prior ?? []).reduce(
    (a: number, r: { free_seconds_applied?: number | null }) => a + (r.free_seconds_applied ?? 0),
    0,
  );
  const freeSecondsApplied = Math.min(
    Math.max(0, FREE_TRIAL_SECONDS - priorFree),
    secondsUsed,
  );

  const month = getUsageMonth();
  const { error } = await admin.from('usage_events').insert({
    user_id: opts.userId,
    note_id: opts.noteId,
    source: opts.source,
    seconds_used: secondsUsed,
    billable_minutes: billableMinutes,
    free_seconds_applied: freeSecondsApplied,
    usage_month: month,
    metadata: { provider: opts.source },
  });
  if (error) {
    // Re-throw so the caller's try/catch can log without failing the request.
    throw new Error(`usage_events insert failed: ${error.message}`);
  }

  return { secondsUsed, billableMinutes, freeSecondsApplied };
}

/**
 * Centralized check for whether Stripe is configured server-side. Used by
 * /api/billing/checkout and the webhook route to fail clearly when env is
 * missing rather than crashing the SDK.
 */
export function isStripeConfigured(): boolean {
  return !!process.env.STRIPE_SECRET_KEY;
}

export function isStripeCheckoutConfigured(): boolean {
  return isStripeConfigured() && !!process.env.STRIPE_PAYG_PRICE_ID;
}
