import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { apiError } from '@/lib/errors';
import { getUsageStatus } from '@/lib/billing';

// GET /api/billing/status
// Aggregated view of the caller's usage + billing state. Cheap enough for
// the UI to poll between runs.
export async function GET() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return apiError('unauthorized', 'Not signed in.');

  const status = await getUsageStatus(user.id);
  return NextResponse.json({
    enforcement_enabled: status.enforcementEnabled,
    billing_mode: status.billingMode,
    subscription_status: status.subscriptionStatus,
    free_seconds_remaining: status.freeSecondsRemaining,
    used_minutes_this_month: status.usedMinutesThisMonth,
    paid_minutes_this_month: status.paidMinutesThisMonth,
    estimated_charge_cents_this_month: status.estimatedChargeCentsThisMonth,
    price_cents_per_minute: status.priceCentsPerMinute,
    card_required: status.cardRequired,
    current_period_end: status.currentPeriodEnd,
  });
}
