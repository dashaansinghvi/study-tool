import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  FREE_TRIAL_SECONDS,
  getUsageStatus,
  isStripeCheckoutConfigured,
  PRO_FAIR_USE_MINUTES,
  PRO_MONTHLY_PRICE_USD,
  type UsageStatus,
} from '@/lib/billing';
import BillingCheckoutButton from '@/components/BillingCheckoutButton';

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const status = await getUsageStatus(user.id);
  const stripeConfigured = isStripeCheckoutConfigured();
  const checkoutMsg = bannerForCheckoutParam(params?.checkout);
  const isSubscribed = status.billingMode === 'payg' && status.hasPaymentMethod;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-10 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight text-text-primary">
          Billing
        </h1>
        <p className="text-base text-text-secondary">
          Start with 2 free minutes. Upgrade when you&rsquo;re ready to keep
          using VoiceBridge.
        </p>
      </header>

      {checkoutMsg && (
        <p
          role="status"
          className={
            checkoutMsg.kind === 'success'
              ? 'rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
              : 'rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200'
          }
        >
          {checkoutMsg.text}
        </p>
      )}

      {!status.enforcementEnabled && (
        <p
          role="status"
          className="rounded-md border border-zinc-300 bg-zinc-100 px-3 py-2 text-xs text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
        >
          Operator note: billing enforcement is currently off. Checkout is
          connected, but usage blocking is disabled for testing.
        </p>
      )}

      <PricingCard isSubscribed={isSubscribed} />

      <UsageCard status={status} />

      <ActionsCard
        status={status}
        stripeConfigured={stripeConfigured}
        isSubscribed={isSubscribed}
      />
    </main>
  );
}

function bannerForCheckoutParam(value: string | undefined) {
  if (value === 'success') {
    return {
      kind: 'success' as const,
      text: 'Thanks — you’re on VoiceBridge Pro.',
    };
  }
  if (value === 'cancelled') {
    return {
      kind: 'warn' as const,
      text: 'Checkout cancelled. You can come back to this page whenever you want to upgrade.',
    };
  }
  return null;
}

function PricingCard({ isSubscribed }: { isSubscribed: boolean }) {
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border-default bg-bg-elevated p-5 shadow-sm">
      <div className="flex flex-col gap-1">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-text-muted">
          VoiceBridge Pro
        </h2>
        <p className="text-2xl font-semibold text-text-primary">
          ${PRO_MONTHLY_PRICE_USD}
          <span className="text-base font-normal text-text-muted"> /month</span>
        </p>
      </div>
      <ul className="flex flex-col gap-2 text-sm text-text-secondary">
        <li>
          <span className="font-medium text-text-primary">
            {(FREE_TRIAL_SECONDS / 60).toFixed(0)} free minutes
          </span>{' '}
          to try VoiceBridge.
        </li>
        <li>
          <span className="font-medium text-text-primary">
            {PRO_FAIR_USE_MINUTES} voice minutes/month fair-use
          </span>{' '}
          included with Pro.
        </li>
        <li>
          Notion export, full note history, connected destinations, and
          Gemini-powered processing.
        </li>
        <li>
          Cancel anytime from your Stripe customer portal.{' '}
          {isSubscribed ? (
            <span className="text-emerald-700 dark:text-emerald-300 font-medium">
              You&rsquo;re subscribed.
            </span>
          ) : null}
        </li>
      </ul>
    </section>
  );
}

function UsageCard({ status }: { status: UsageStatus }) {
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border-default bg-bg-elevated p-5 shadow-sm">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-text-muted">
        Your usage
      </h2>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Stat
          label="Free trial remaining"
          value={`${status.freeSecondsRemaining}s`}
        />
        <Stat
          label="Voice minutes this month"
          value={`${status.usedMinutesThisMonth} / ${PRO_FAIR_USE_MINUTES} min`}
        />
        <Stat label="Current plan" value={planLabel(status)} />
        <Stat
          label="Subscription"
          value={subscriptionLabel(status)}
        />
      </dl>
      <p className="text-xs text-text-muted">
        Fair-use allowance: {PRO_FAIR_USE_MINUTES} voice minutes/month.
        {status.currentPeriodEnd
          ? ` Current period ends ${new Date(status.currentPeriodEnd).toLocaleDateString()}.`
          : ''}
      </p>
    </section>
  );
}

function planLabel(status: UsageStatus): string {
  if (status.billingMode === 'payg' && status.hasPaymentMethod) {
    return 'VoiceBridge Pro';
  }
  if (status.freeSecondsRemaining > 0) return 'Free trial';
  return 'Free trial (used)';
}

function subscriptionLabel(status: UsageStatus): string {
  if (status.billingMode === 'payg' && status.subscriptionStatus) {
    return status.subscriptionStatus;
  }
  return '—';
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-lg border border-border-default bg-bg-subtle p-3">
      <dt className="text-[10px] font-mono uppercase tracking-widest text-text-muted">{label}</dt>
      <dd className="text-lg font-semibold text-text-primary">
        {value}
      </dd>
    </div>
  );
}

function ActionsCard({
  status,
  stripeConfigured,
  isSubscribed,
}: {
  status: UsageStatus;
  stripeConfigured: boolean;
  isSubscribed: boolean;
}) {
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border-default bg-bg-elevated p-5 shadow-sm">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-text-muted">
        {isSubscribed ? 'Manage subscription' : 'Upgrade to VoiceBridge Pro'}
      </h2>

      {!stripeConfigured && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          Stripe is not configured yet. The operator needs to set
          <code className="mx-1 rounded bg-amber-100 px-1 py-0.5 text-xs dark:bg-amber-900/40">
            STRIPE_SECRET_KEY
          </code>
          and
          <code className="mx-1 rounded bg-amber-100 px-1 py-0.5 text-xs dark:bg-amber-900/40">
            STRIPE_PAYG_PRICE_ID
          </code>
          before checkout works.
        </p>
      )}

      {isSubscribed ? (
        <p className="text-sm text-text-secondary">
          VoiceBridge Pro is active on this account. You can update payment
          details or cancel from the Stripe customer portal.
        </p>
      ) : (
        <p className="text-sm text-text-secondary">
          Start with 2 free minutes — no card needed. When you&rsquo;re ready,
          subscribe to VoiceBridge Pro for ${PRO_MONTHLY_PRICE_USD}/month and
          keep capturing without limits.
        </p>
      )}

      <div>
        <BillingCheckoutButton
          disabled={!stripeConfigured}
          label={
            isSubscribed
              ? 'Manage subscription'
              : 'Subscribe to VoiceBridge Pro'
          }
        />
      </div>

      <p className="text-xs text-text-muted">
        Pro includes Notion export, full note history, connected destinations,
        and Gemini-powered processing. Other destinations (Google Docs,
        OneNote, Obsidian, native iPhone app) are coming soon.
        {status.cardRequired && !isSubscribed
          ? ' Your free trial is used up — subscribe to keep recording.'
          : ''}
      </p>
    </section>
  );
}
