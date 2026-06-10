import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { apiError } from '@/lib/errors';
import {
  getOrCreateBillingProfile,
  isStripeCheckoutConfigured,
} from '@/lib/billing';

// POST /api/billing/checkout
//
// Creates a Stripe Checkout session in subscription mode for the VoiceBridge
// Pro plan (configured via STRIPE_PAYG_PRICE_ID — the env name predates the
// flat-fee plan; the value points at whichever recurring price Stripe is
// currently selling). We never expose the secret key, and we never log
// session URLs — the response carries them to the client and that's it.
//
// 503 returned (no crash) when Stripe env is incomplete; the UI grays out
// the "Subscribe to VoiceBridge Pro" button and shows
// "Stripe is not configured yet."

export async function POST(request: Request) {
  if (!isStripeCheckoutConfigured()) {
    return apiError(
      'not_configured',
      'Stripe is not configured yet. Set STRIPE_SECRET_KEY and STRIPE_PAYG_PRICE_ID.',
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return apiError('unauthorized', 'Not signed in.');

  const profile = await getOrCreateBillingProfile(user.id);

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  const origin = new URL(request.url).origin;

  // Create the Stripe customer if we don't have one yet. Metadata carries the
  // Supabase user id so the webhook can resolve back.
  let customerId = profile.stripe_customer_id;
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: user.email ?? undefined,
      metadata: { supabase_user_id: user.id },
    });
    customerId = customer.id;
    const admin = createSupabaseAdminClient();
    await admin
      .from('billing_profiles')
      .update({ stripe_customer_id: customerId })
      .eq('user_id', user.id);
  }

  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer: customerId,
    line_items: [{ price: process.env.STRIPE_PAYG_PRICE_ID!, quantity: 1 }],
    success_url: `${origin}/app/billing?checkout=success`,
    cancel_url: `${origin}/app/billing?checkout=cancelled`,
    client_reference_id: user.id,
    subscription_data: { metadata: { supabase_user_id: user.id } },
    allow_promotion_codes: false,
  });

  if (!session.url) {
    return apiError('upstream_failed', 'Stripe did not return a checkout URL.');
  }
  return NextResponse.json({ url: session.url });
}
