#!/usr/bin/env node
// VoiceBridge — ship unreported billable usage to Stripe metered billing.
//
// What it does
//   1. Selects usage_events where billable_minutes_reported < billable_minutes
//      AND stripe_usage_record_id IS NULL.
//   2. For each event:
//      - Skip rows whose user has no stripe_subscription_id (no card yet).
//      - Skip the free-trial portion: report only billable_minutes -
//        ceil(free_seconds_applied / 60).
//      - POST a Stripe UsageRecord with action='increment' and an idempotency
//        key derived from the event id (re-runnable).
//      - Update billable_minutes_reported + stripe_usage_record_id.
//
// Run cadence: every hour during a billing period, or right before invoice
// finalization. Safe to run repeatedly; idempotency keys prevent double-charging.
//
// USAGE:
//   export SUPABASE_URL='https://<ref>.supabase.co'
//   export SUPABASE_SERVICE_ROLE_KEY='...'
//   export STRIPE_SECRET_KEY='sk_test_...'
//   node scripts/report-stripe-usage.mjs [--dry-run] [--limit 500]
//
// Exits 0 on success, 1 on any failure.

import { createClient } from '@supabase/supabase-js';
import Stripe from 'stripe';

const DRY_RUN = process.argv.includes('--dry-run');
const LIMIT = (() => {
  const i = process.argv.indexOf('--limit');
  if (i === -1) return 500;
  const n = parseInt(process.argv[i + 1] ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : 500;
})();

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;
const stripeKey = process.env.STRIPE_SECRET_KEY;

if (!url || !serviceRole) {
  console.error(
    '❌ SUPABASE_URL / NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.',
  );
  process.exit(1);
}
if (!stripeKey) {
  console.error('❌ STRIPE_SECRET_KEY is required.');
  process.exit(1);
}

const supabase = createClient(url, serviceRole, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const stripe = new Stripe(stripeKey);

const { data: events, error } = await supabase
  .from('usage_events')
  .select(
    'id, user_id, billable_minutes, billable_minutes_reported, free_seconds_applied, counted_at',
  )
  .is('stripe_usage_record_id', null)
  .order('counted_at', { ascending: true })
  .limit(LIMIT);

if (error) {
  console.error('❌ Failed to load usage_events:', error.message);
  process.exit(1);
}

if (!events || events.length === 0) {
  console.log('Nothing to report.');
  process.exit(0);
}

console.log(
  `${events.length} unreported usage_event(s).${DRY_RUN ? ' (dry-run)' : ''}`,
);

let reported = 0;
let skipped = 0;
let failed = 0;

for (const ev of events) {
  const freeMinutes = Math.ceil((ev.free_seconds_applied ?? 0) / 60);
  const billable = Math.max(0, (ev.billable_minutes ?? 0) - freeMinutes);
  if (billable === 0) {
    console.log(`  · ${ev.id} — fully covered by free trial, skipping`);
    skipped += 1;
    continue;
  }

  // Resolve the user's subscription_item id. Two reads kept separate so a
  // missing profile doesn't fail the whole batch.
  const { data: profile } = await supabase
    .from('billing_profiles')
    .select('stripe_subscription_id')
    .eq('user_id', ev.user_id)
    .maybeSingle();
  if (!profile?.stripe_subscription_id) {
    console.log(`  · ${ev.id} — user has no subscription, skipping`);
    skipped += 1;
    continue;
  }

  let subscriptionItemId;
  try {
    const sub = await stripe.subscriptions.retrieve(profile.stripe_subscription_id);
    subscriptionItemId = sub.items?.data?.[0]?.id;
  } catch (err) {
    console.error(
      `  ✗ ${ev.id} — could not load subscription:`,
      err instanceof Error ? err.message : 'unknown',
    );
    failed += 1;
    continue;
  }
  if (!subscriptionItemId) {
    console.log(`  · ${ev.id} — subscription has no items, skipping`);
    skipped += 1;
    continue;
  }

  if (DRY_RUN) {
    console.log(
      `  · ${ev.id} — would report ${billable} min on item ${subscriptionItemId}`,
    );
    continue;
  }

  try {
    // Idempotency: same event id always produces the same usage record.
    const record = await stripe.subscriptionItems.createUsageRecord(
      subscriptionItemId,
      { quantity: billable, action: 'increment' },
      { idempotencyKey: `usage_event_${ev.id}` },
    );
    const { error: updateError } = await supabase
      .from('usage_events')
      .update({
        billable_minutes_reported: billable + freeMinutes,
        stripe_usage_record_id: record.id,
      })
      .eq('id', ev.id);
    if (updateError) {
      console.error(
        `  ✗ ${ev.id} — Stripe reported (${record.id}) but DB update failed:`,
        updateError.message,
      );
      failed += 1;
      continue;
    }
    console.log(`  ✓ ${ev.id} — reported ${billable} min (${record.id})`);
    reported += 1;
  } catch (err) {
    console.error(
      `  ✗ ${ev.id} — Stripe usage record failed:`,
      err instanceof Error ? err.message : 'unknown',
    );
    failed += 1;
  }
}

console.log(
  `\nDone. reported=${reported} skipped=${skipped} failed=${failed}${DRY_RUN ? ' (dry-run)' : ''}`,
);
process.exit(failed > 0 ? 1 : 0);
