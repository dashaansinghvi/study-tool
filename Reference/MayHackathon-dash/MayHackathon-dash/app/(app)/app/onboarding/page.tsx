import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getSetupStatus } from '@/lib/setup-status';
import MobileInstallInstructions from '@/components/MobileInstallInstructions';
import OnboardingQuestions from '@/components/OnboardingQuestions';

// Onboarding = setup checklist.
//
// First visit (profile.onboarded_at === null): we mark the user as onboarded
// immediately so they can navigate freely afterwards without the authed
// layout bouncing them back. The checklist remains visible — it's not a
// gate, just a guide.
//
// Three cards:
//   1. Connect Notion         → /api/integrations/notion/start?return=/app/onboarding
//   2. Choose destination     → /app/destinations
//   3. Record your first note → /app/record
//
// A secondary "Continue without connecting" link goes straight to /app/record
// for users who want to try the voice flow before wiring up an export target.

type Step = {
  index: number;
  title: string;
  description: string;
  status: 'complete' | 'todo';
  primary: { href: string; label: string };
  secondary?: { href: string; label: string };
  details?: React.ReactNode;
};

async function markOnboardedIfNeeded(userId: string, onboardedAt: string | null) {
  if (onboardedAt) return;
  const supabase = await createSupabaseServerClient();
  await supabase
    .from('profiles')
    .upsert({
      id: userId,
      onboarded_at: new Date().toISOString()
    });
}

async function saveDisplayName(formData: FormData) {
  'use server';
  const displayName = String(formData.get('display_name') ?? '').trim();
  if (!displayName) return;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  await supabase
    .from('profiles')
    .update({ display_name: displayName })
    .eq('id', user.id);
  redirect('/app/onboarding');
}

export default async function OnboardingPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data } = await supabase
    .from('profiles')
    .select('display_name, onboarded_at')
    .eq('id', user.id)
    .maybeSingle();

  const profile = data as { display_name: string | null; onboarded_at: string | null } | null;

  // Check if onboarding questions are needed (no proper name set yet)
  const rawDisplayName = profile?.display_name || '';
  const needsQuestions =
    !rawDisplayName.trim() ||
    rawDisplayName.toLowerCase() === 'demo' ||
    rawDisplayName.toLowerCase() === 'demo user' ||
    rawDisplayName.toLowerCase() === 'user demo';

  // Mark onboarded on first visit so the user can navigate without looping
  // back here. The checklist is informational from this point on.
  await markOnboardedIfNeeded(user.id, profile?.onboarded_at ?? null);

  const setup = await getSetupStatus(supabase, user.id);

  const steps: Step[] = [
    {
      index: 1,
      title: 'Connect a note app',
      description:
        'VoiceBridge can send confirmed voice notes straight into your workspace. Start with Notion — more apps are on the way.',
      status: setup.hasNotionConnection ? 'complete' : 'todo',
      primary: setup.hasNotionConnection
        ? { href: '/app/extensions', label: 'Manage connection' }
        : {
            href: '/api/integrations/notion/start?return=/app/onboarding',
            label: 'Connect Notion',
          },
      details: setup.hasNotionConnection ? (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Connected workspace:{' '}
          <span className="font-medium text-zinc-900 dark:text-zinc-50">
            {setup.notionWorkspaceName ?? 'Notion workspace'}
          </span>
        </p>
      ) : (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          We&apos;ll redirect you to Notion to pick which pages VoiceBridge can
          write to. The connection is per-user — your token never leaves the
          server, and it&apos;s stored encrypted.
        </p>
      ),
    },
    {
      index: 2,
      title: 'Choose where notes should go',
      description:
        'Pick a Notion page or database as your default destination. Confirmed voice notes will automatically appear there.',
      status: setup.hasDefaultNotionDestination ? 'complete' : 'todo',
      primary: setup.hasDefaultNotionDestination
        ? { href: '/app/destinations', label: 'Change destination' }
        : { href: '/app/destinations', label: 'Choose destination' },
      details: setup.hasDefaultNotionDestination ? (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Default:{' '}
          <span className="font-medium text-zinc-900 dark:text-zinc-50">
            {setup.defaultDestinationName}
          </span>{' '}
          ·{' '}
          {setup.defaultExportMode === 'append' ? 'Append' : 'Create new'}
        </p>
      ) : setup.hasNotionConnection ? (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Search or paste a page / database you shared with VoiceBridge. Tick{' '}
          <em>Set as default</em> so it becomes the automatic export target.
        </p>
      ) : (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Connect Notion first, then pick a destination here.
        </p>
      ),
    },
    {
      index: 3,
      title: 'Record your first note',
      description:
        'Talk to the VoiceBridge agent or paste a transcript. After you confirm, the note shows up here — and in your default destination if you set one.',
      status: 'todo',
      primary: { href: '/app/record', label: 'Start recording' },
    },
  ];

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 py-10 sm:px-6 sm:py-16">
      <header className="flex flex-col gap-3">
        <p className="text-sm font-medium uppercase tracking-widest text-zinc-500">
          Welcome to VoiceBridge
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-4xl">
          Set up your workspace
        </h1>
        <p className="text-base text-zinc-600 dark:text-zinc-400">
          Connect a note app so VoiceBridge can place notes where you actually
          work. Without a connected destination, notes stay in VoiceBridge.
          With a default destination, confirmed voice notes can appear
          automatically in Notion.
        </p>
        <p className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900/40 dark:text-zinc-300">
          Start with{' '}
          <span className="font-semibold text-zinc-900 dark:text-zinc-50">
            2 free minutes
          </span>
          . VoiceBridge Pro is{' '}
          <span className="font-semibold text-zinc-900 dark:text-zinc-50">
            $12/month
          </span>{' '}
          and includes 200 voice minutes/month fair-use. No card needed for the
          free trial.{' '}
          <Link
            href="/app/billing"
            className="underline hover:text-zinc-900 dark:hover:text-zinc-50"
          >
            See billing details
          </Link>
          .
        </p>
      </header>

      {needsQuestions && (
        <OnboardingQuestions initialEmail={user.email ?? ''} />
      )}

      <ol className="flex flex-col gap-4">
        {steps.map((s) => (
          <li
            key={s.index}
            className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
              <div className="flex items-start gap-3">
                <StepBadge index={s.index} complete={s.status === 'complete'} />
                <div className="flex flex-col gap-1">
                  <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                    {s.title}
                  </h2>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    {s.description}
                  </p>
                </div>
              </div>
              <span
                className={`inline-flex w-fit shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                  s.status === 'complete'
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                    : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200'
                }`}
              >
                {s.status === 'complete' ? 'Done' : 'Todo'}
              </span>
            </div>

            {s.details && <div className="pl-0 sm:pl-11">{s.details}</div>}

            <div className="flex flex-wrap items-center gap-3 pl-0 sm:pl-11">
              <Link
                href={s.primary.href}
                className={`inline-flex w-full items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium transition-colors sm:w-auto ${
                  s.status === 'complete'
                    ? 'border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800'
                    : 'bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200'
                }`}
              >
                {s.primary.label}
              </Link>
              {s.secondary && (
                <Link
                  href={s.secondary.href}
                  className="text-sm text-zinc-500 underline hover:text-zinc-900 dark:hover:text-zinc-50"
                >
                  {s.secondary.label}
                </Link>
              )}
            </div>
          </li>
        ))}
      </ol>

      <MobileInstallInstructions />

      <div className="flex flex-col items-start gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-sm dark:border-zinc-800 dark:bg-zinc-900/50">
        <p className="text-zinc-700 dark:text-zinc-300">
          Need to come back to this later? Setup lives in{' '}
          <Link
            href="/app/extensions"
            className="underline hover:text-zinc-900 dark:hover:text-zinc-50"
          >
            Extensions
          </Link>{' '}
          and{' '}
          <Link
            href="/app/destinations"
            className="underline hover:text-zinc-900 dark:hover:text-zinc-50"
          >
            Destinations
          </Link>
          .
        </p>
        <Link
          href="/app/record"
          className="text-sm text-zinc-500 underline hover:text-zinc-900 dark:hover:text-zinc-50"
        >
          Continue without connecting
        </Link>
      </div>
    </main>
  );
}

function StepBadge({ index, complete }: { index: number; complete: boolean }) {
  return (
    <span
      aria-hidden
      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
        complete
          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
          : 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
      }`}
    >
      {complete ? '✓' : index}
    </span>
  );
}
