import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getSetupStatus, type SetupStatus } from '@/lib/setup-status';
import {
  getUsageStatus,
  type UsageStatus,
  PRO_FAIR_USE_MINUTES,
  PRO_MONTHLY_PRICE_USD,
} from '@/lib/billing';
import RecordCaptureFlow from '@/components/RecordCaptureFlow';
import RecordDebugPanel from '@/components/RecordDebugPanel';
import WelcomeToast from '@/components/WelcomeToast';

// Voice recording portal — Mission Control layout. All user attention focused
// on the interactive voice circle with ambient glow and live transcript feed.
// Setup banners and usage tracking are cleanly merged above the visualizer.
export default async function RecordPage({
  searchParams,
}: {
  searchParams: Promise<{ debug?: string | string[] }>;
}) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const [setup, usage, { data: profile }] = await Promise.all([
    getSetupStatus(supabase, user.id),
    getUsageStatus(user.id),
    supabase
      .from('profiles')
      .select('display_name')
      .eq('id', user.id)
      .maybeSingle(),
  ]);

  // Check if name is missing or a generic placeholder
  const rawDisplayName = profile?.display_name || '';
  const isPlaceholder =
    !rawDisplayName.trim() ||
    rawDisplayName.toLowerCase() === 'demo' ||
    rawDisplayName.toLowerCase() === 'demo user' ||
    rawDisplayName.toLowerCase() === 'user demo';

  // Fallback to a customized email prefix if no proper name is set yet,
  // to avoid showing a hardcoded name that isn't theirs.
  let displayName = isPlaceholder
    ? user.email?.split('@')[0] || 'User'
    : rawDisplayName;


  // Opt-in debug panel: /app/record?debug=1 surfaces operator diagnostics
  const sp = await searchParams;
  const debugRaw = sp?.debug;
  const debugFlag = Array.isArray(debugRaw) ? debugRaw[0] : debugRaw;
  const debugOn = debugFlag === '1' || debugFlag === 'true';

  return (
    <main className="flex flex-1 flex-col items-center justify-center p-5 relative min-h-[calc(100vh-8rem)] mx-auto w-full max-w-4xl">
      {/* Multi-layered ambient glow backdrop */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {/* Central accent glow */}
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-1000"
          style={{
            width: 480,
            height: 480,
            background: 'radial-gradient(circle, rgba(164,120,100,0.10) 0%, transparent 72%)',
            filter: 'blur(40px)',
          }}
        />
        {/* Secondary warm tone glow offset */}
        <div
          className="absolute right-1/4 top-1/3 rounded-full animate-ring-breathe-slower"
          style={{
            width: 280,
            height: 280,
            background: 'radial-gradient(circle, rgba(233,208,194,0.06) 0%, transparent 70%)',
            filter: 'blur(60px)',
          }}
        />
      </div>

      {/* Structured Content Zone */}
      <div className="relative z-10 w-full max-w-2xl flex flex-col gap-2 md:gap-4 mb-2 md:mt-2">
        {/* Mobile View: Flat Status Strip side-by-side (24px high) */}
        <div className="grid grid-cols-2 gap-2 md:hidden w-full">
          <UsageBannerMobile usage={usage} />
          <SetupBannerMobile setup={setup} />
        </div>

        {/* Desktop View: Full-sized Technical Cards */}
        <div className="hidden md:flex md:flex-col md:gap-4 w-full">
          <UsageBannerDesktop usage={usage} />
          <SetupBannerDesktop setup={setup} />
        </div>

        {debugOn && <RecordDebugPanel />}
      </div>

      <WelcomeToast displayName={displayName} />
      <RecordCaptureFlow displayName={displayName} />
    </main>
  );
}

// ── Desktop Banners (PC) ──────────────────────────────────────────────────────

function UsageBannerDesktop({ usage }: { usage: UsageStatus }) {
  const isSubscribed = usage.billingMode === 'payg' && usage.hasPaymentMethod;

  if (!usage.enforcementEnabled) {
    if (isSubscribed) {
      return (
        <aside
          role="status"
          className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3 text-xs font-mono text-emerald-600 dark:text-emerald-400"
        >
          ● VoiceBridge Pro Active · {PRO_FAIR_USE_MINUTES} voice minutes/month fair-use.
        </aside>
      );
    }
    return (
      <aside
        role="status"
        className="rounded-xl border border-[color:var(--border-default)] bg-[color:var(--bg-elevated)] px-4 py-3 text-xs font-mono text-[color:var(--text-secondary)]"
      >
        ● Operator note: billing enforcement is off. Sandbox billing active.
      </aside>
    );
  }

  if (isSubscribed) {
    return (
      <aside
        role="status"
        className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3 text-xs font-mono text-emerald-600 dark:text-emerald-400"
      >
        ● VoiceBridge Pro Active · {PRO_FAIR_USE_MINUTES} min allowance ·{' '}
        <span className="font-bold">{usage.usedMinutesThisMonth} min</span> used.
      </aside>
    );
  }

  if (usage.cardRequired) {
    return (
      <aside
        role="status"
        className="flex flex-col gap-3 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-xs font-mono text-red-500 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex flex-col gap-1">
          <p className="font-bold">● Free trial completed. Subscribe to continue capturing.</p>
          <p className="text-[10px] text-red-400/80">
            VoiceBridge Pro is ${PRO_MONTHLY_PRICE_USD}/mo for {PRO_FAIR_USE_MINUTES} monthly minutes.
          </p>
        </div>
        <Link
          href="/app/billing"
          className="btn-primary px-4 py-2 text-[10px] font-bold uppercase tracking-widest min-h-0 h-8 flex items-center justify-center bg-red-600 hover:bg-red-700 text-white border-transparent"
        >
          Subscribe
        </Link>
      </aside>
    );
  }

  return (
    <aside
      role="status"
      className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3 text-xs font-mono text-emerald-600 dark:text-emerald-400"
    >
      ● Trial Status: <span className="font-bold">{usage.freeSecondsRemaining}s</span> remaining of your 2-minute trial.
    </aside>
  );
}

function SetupBannerDesktop({ setup }: { setup: SetupStatus }) {
  if (setup.setupComplete) {
    return (
      <aside
        role="status"
        className="flex flex-col gap-1 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3 text-xs font-mono text-emerald-600 dark:text-emerald-400"
      >
        <p className="font-bold">● Auto-Export Pipeline Active.</p>
        <p className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80">
          Confirmed notes will route to database{' '}
          <span className="font-bold underline">{setup.defaultDestinationName}</span>
          {setup.defaultExportMode === 'append' ? ' (Append mode).' : ' (Create mode).'}
        </p>
      </aside>
    );
  }

  if (setup.hasNotionConnection) {
    return (
      <aside
        role="status"
        className="flex flex-col gap-3 rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-xs font-mono text-amber-500 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex flex-col gap-1">
          <p className="font-bold">● Notion connected, but auto-export destination is unset.</p>
          <p className="text-[10px] text-amber-500/80">
            Spoken notes will remain inside the app until you export them manually.
          </p>
        </div>
        <Link
          href="/app/destinations"
          className="btn-primary px-4 py-2 text-[10px] font-bold uppercase tracking-widest min-h-0 h-8 flex items-center justify-center bg-amber-600 hover:bg-amber-700 text-white border-transparent"
        >
          Map Target
        </Link>
      </aside>
    );
  }

  return (
    <aside
      role="status"
      className="flex flex-col gap-3 rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-xs font-mono text-amber-500"
    >
      <div className="flex flex-col gap-1">
        <p className="font-bold">● Connect Notion to automatically sync voice notes.</p>
        <p className="text-[10px] text-amber-500/80">
          You can record notes locally now and connect to Notion later.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3 mt-1">
        <a
          href="/api/integrations/notion/start?return=/app/record"
          className="btn-primary px-4 py-2 text-[10px] font-bold uppercase tracking-widest min-h-0 h-8 flex items-center justify-center bg-amber-600 hover:bg-amber-700 text-white border-transparent"
        >
          Connect Notion
        </a>
      </div>
    </aside>
  );
}

// ── Mobile Banners (Space-Saving Strips) ──────────────────────────────────────

function UsageBannerMobile({ usage }: { usage: UsageStatus }) {
  const isSubscribed = usage.billingMode === 'payg' && usage.hasPaymentMethod;

  let message = '';
  let colorClass = '';

  if (!usage.enforcementEnabled) {
    message = isSubscribed ? `● Pro · ${PRO_FAIR_USE_MINUTES}m` : '● Sandbox Active';
    colorClass = isSubscribed
      ? 'border-emerald-500/20 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400'
      : 'border-[color:var(--border-default)] bg-[color:var(--bg-elevated)] text-[color:var(--text-secondary)]';
  } else if (isSubscribed) {
    message = `● Pro · ${usage.usedMinutesThisMonth}/${PRO_FAIR_USE_MINUTES}m`;
    colorClass = 'border-emerald-500/20 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400';
  } else if (usage.cardRequired) {
    message = '● Trial Over · Subscribe';
    colorClass = 'border-red-500/20 bg-red-500/5 text-red-500 animate-pulse';
  } else {
    message = `● Trial · ${usage.freeSecondsRemaining}s left`;
    colorClass = 'border-emerald-500/20 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400';
  }

  return (
    <aside
      role="status"
      className={`rounded-lg border px-2.5 py-1 text-[9px] font-mono text-center truncate ${colorClass}`}
    >
      {message}
    </aside>
  );
}

function SetupBannerMobile({ setup }: { setup: SetupStatus }) {
  let message = '';
  let colorClass = '';

  if (setup.setupComplete) {
    message = `● Synced · ${setup.defaultDestinationName}`;
    colorClass = 'border-emerald-500/20 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400';
  } else if (setup.hasNotionConnection) {
    message = '● Connected · Map Target';
    colorClass = 'border-amber-500/20 bg-amber-500/5 text-amber-500';
  } else {
    message = '● Sync Offline';
    colorClass = 'border-amber-500/20 bg-amber-500/5 text-amber-500';
  }

  return (
    <aside
      role="status"
      className={`rounded-lg border px-2.5 py-1 text-[9px] font-mono text-center truncate ${colorClass}`}
    >
      {message}
    </aside>
  );
}
