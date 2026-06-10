import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { apiError } from '@/lib/errors';
import { isStripeConfigured } from '@/lib/billing';

// POST /api/billing/webhook
//
// Stripe webhook receiver. Verifies the signature before any side effect;
// idempotent updates to billing_profiles keyed by stripe_customer_id /
// stripe_subscription_id. Events handled:
//
//   checkout.session.completed       — first link of customer ↔ subscription
//   customer.subscription.created    — initial subscription state
//   customer.subscription.updated    — status / period changes
//   customer.subscription.deleted    — cancellation → flip back to free_trial
//   invoice.payment_succeeded        — flips first_successful_invoice_at
//   invoice.payment_failed           — status update only
//
// 503 returned (no crash) when STRIPE_WEBHOOK_SECRET / STRIPE_SECRET_KEY are
// missing. Never logs the event body — only the type + customer id.

export const dynamic = 'force-dynamic';

type SubscriptionLite = {
  status: string;
  current_period_start?: number;
  current_period_end?: number;
  customer?: string | { id: string };
  metadata?: Record<string, string>;
};

function readPeriod(field: number | undefined): string | null {
  if (typeof field !== 'number' || !Number.isFinite(field)) return null;
  return new Date(field * 1000).toISOString();
}

function readCustomerId(c: SubscriptionLite['customer']): string | null {
  if (typeof c === 'string') return c;
  if (c && typeof c === 'object' && 'id' in c) return c.id;
  return null;
}

export async function POST(req: Request) {
  if (!isStripeConfigured() || !process.env.STRIPE_WEBHOOK_SECRET) {
    return apiError(
      'not_configured',
      'Stripe webhook not configured. Set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET.',
    );
  }

  const signature = req.headers.get('stripe-signature');
  if (!signature) {
    return apiError('unauthorized', 'Missing stripe-signature header.');
  }

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  const payload = await req.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      payload,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!,
    );
  } catch (err) {
    console.error(
      '[billing/webhook] signature verification failed',
      err instanceof Error ? err.message : 'unknown',
    );
    return apiError('unauthorized', 'Invalid Stripe signature.');
  }

  const admin = createSupabaseAdminClient();

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        const supabaseUserId =
          (session.client_reference_id as string | null) ??
          (session.metadata?.supabase_user_id ?? null);
        const customerId = typeof session.customer === 'string'
          ? session.customer
          : session.customer?.id ?? null;
        const subscriptionId =
          typeof session.subscription === 'string'
            ? session.subscription
            : session.subscription?.id ?? null;
        if (supabaseUserId && customerId) {
          await admin
            .from('billing_profiles')
            .update({
              stripe_customer_id: customerId,
              stripe_subscription_id: subscriptionId,
              billing_mode: 'payg',
            })
            .eq('user_id', supabaseUserId);
        } else if (customerId) {
          await admin
            .from('billing_profiles')
            .update({
              stripe_subscription_id: subscriptionId,
              billing_mode: 'payg',
            })
            .eq('stripe_customer_id', customerId);
        }
        break;
      }
      case 'customer.subscription.created':
      case 'customer.subscription.updated': {
        const sub = event.data.object as unknown as SubscriptionLite & {
          id: string;
        };
        const customerId = readCustomerId(sub.customer);
        if (!customerId) break;
        await admin
          .from('billing_profiles')
          .update({
            stripe_subscription_id: sub.id,
            subscription_status: sub.status,
            current_period_start: readPeriod(sub.current_period_start),
            current_period_end: readPeriod(sub.current_period_end),
            billing_mode: 'payg',
          })
          .eq('stripe_customer_id', customerId);
        break;
      }
      case 'customer.subscription.deleted': {
        const sub = event.data.object as unknown as SubscriptionLite & {
          id: string;
        };
        const customerId = readCustomerId(sub.customer);
        if (!customerId) break;
        await admin
          .from('billing_profiles')
          .update({
            subscription_status: 'canceled',
            billing_mode: 'free_trial',
          })
          .eq('stripe_customer_id', customerId);
        break;
      }
      case 'invoice.payment_succeeded': {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId =
          typeof invoice.customer === 'string'
            ? invoice.customer
            : invoice.customer?.id ?? null;
        if (!customerId) break;
        await admin
          .from('billing_profiles')
          .update({
            first_successful_invoice_at: new Date().toISOString(),
            subscription_status: 'active',
          })
          .eq('stripe_customer_id', customerId)
          .is('first_successful_invoice_at', null);
        // Always ensure subscription_status is current too (separate update so
        // the .is() filter above doesn't shrink the second one).
        await admin
          .from('billing_profiles')
          .update({ subscription_status: 'active' })
          .eq('stripe_customer_id', customerId);
        break;
      }
      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId =
          typeof invoice.customer === 'string'
            ? invoice.customer
            : invoice.customer?.id ?? null;
        if (!customerId) break;
        await admin
          .from('billing_profiles')
          .update({ subscription_status: 'past_due' })
          .eq('stripe_customer_id', customerId);
        break;
      }
      default:
        // Other events ignored — we don't want to log every type.
        break;
    }
  } catch (err) {
    console.error(
      '[billing/webhook] handler failed for event',
      event.type,
      err instanceof Error ? err.message : 'unknown',
    );
    return apiError('internal', 'Webhook handler error.');
  }

  return NextResponse.json({ received: true });
}
