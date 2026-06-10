import Link from 'next/link';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import NotionConnectionCard, {
  type DefaultDestinationSummary,
  type NotionConnection,
} from '@/components/NotionConnectionCard';
import { describeActiveProcessing, providerLabel } from '@/lib/ai-provider';

type Banner =
  | { kind: 'success'; message: string }
  | { kind: 'error'; message: string }
  | null;

type ComingSoonConnector = {
  name: string;
  description: string;
};

const COMING_SOON: ComingSoonConnector[] = [
  {
    name: 'Google Docs / Drive',
    description: 'Send notes into a Google Doc or Drive folder you select.',
  },
  {
    name: 'Gmail',
    description: 'Draft emails automatically from captured action items.',
  },
  {
    name: 'Google Calendar',
    description: 'Schedule events from voice meetings and tasks.',
  },
];


function bannerFromParam(value: string | undefined): Banner {
  if (value === 'connected') {
    return { kind: 'success', message: 'Notion connected. You can manage destinations now.' };
  }
  if (value === 'not_configured') {
    return {
      kind: 'error',
      message:
        'Notion OAuth is not fully configured on this deployment. Ask the operator to set NOTION_CLIENT_ID / NOTION_CLIENT_SECRET / NOTION_REDIRECT_URI / INTEGRATION_ENCRYPTION_KEY.',
    };
  }
  if (value === 'error') {
    return {
      kind: 'error',
      message:
        'Notion did not finish connecting. The state may have expired — try clicking Connect Notion again.',
    };
  }
  return null;
}

type ConnectionRow = {
  id: string;
  workspace_id: string | null;
  workspace_name: string | null;
  workspace_icon: string | null;
  bot_id: string | null;
  updated_at: string;
};

export default async function ExtensionsPage({
  searchParams,
}: {
  searchParams: Promise<{ notion?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawNotion = params?.notion;
  const notionParam = Array.isArray(rawNotion) ? rawNotion[0] : rawNotion;
  const banner = bannerFromParam(notionParam);

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let connection: NotionConnection | null = null;
  let defaultDestination: DefaultDestinationSummary | null = null;
  if (user) {
    const [{ data: connData }, { data: destData }] = await Promise.all([
      supabase
        .from('connected_accounts')
        .select('id, workspace_id, workspace_name, workspace_icon, bot_id, updated_at')
        .eq('provider', 'notion')
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('destinations')
        .select('id, name, destination_type, default_export_mode')
        .eq('provider', 'notion')
        .eq('is_default', true)
        .maybeSingle(),
    ]);

    const connRow = connData as ConnectionRow | null;
    const destRow = destData as DefaultDestinationSummary | null;

    if (connRow) {
      connection = {
        id: connRow.id,
        workspaceId: connRow.workspace_id,
        workspaceName: connRow.workspace_name,
        workspaceIcon: connRow.workspace_icon,
        botId: connRow.bot_id,
        connectedAt: connRow.updated_at,
      };
    }
    if (destRow) {
      defaultDestination = destRow;
    }
  }

  const hasInternalFallback = Boolean(
    process.env.NOTION_INTERNAL_TOKEN_OPTIONAL &&
      process.env.NOTION_INTERNAL_TOKEN_OPTIONAL.length > 0,
  );

  const processing = describeActiveProcessing();
  const processingLabel = providerLabel(processing.effective);
  const processingPillTone =
    processing.effective === null
      ? 'border-error bg-error/10 text-text-primary'
      : processing.effective === 'demo'
        ? 'border-warning bg-warning/10 text-text-primary'
        : 'border-success bg-success/10 text-text-primary';

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-6 py-12">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-3xl font-semibold tracking-tight text-text-primary">
            Extensions
          </h1>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${processingPillTone}`}
            title={processing.reason}
          >
            AI processing: {processingLabel}
          </span>
        </div>
        <p className="text-base text-text-secondary">
          Connect the apps VoiceBridge can send notes to. After connecting an
          app, choose a{' '}
          <Link
            href="/app/destinations"
            className="underline hover:text-text-primary transition-colors"
          >
            destination
          </Link>{' '}
          so notes can export automatically. Without a connected destination,
          notes stay in VoiceBridge.
        </p>
      </header>

      {banner && (
        <p
          role={banner.kind === 'error' ? 'alert' : 'status'}
          className={
            banner.kind === 'success'
              ? 'rounded-md border border-success bg-success/10 px-4 py-3 text-sm text-text-primary'
              : 'rounded-md border border-error bg-error/10 px-4 py-3 text-sm text-text-primary'
          }
        >
          {banner.message}
        </p>
      )}

      <ul className="flex flex-col gap-4">
        <li className="flex flex-col gap-3 rounded-xl border border-border-default bg-bg-elevated p-5 shadow-sm">
          <NotionConnectionCard
            connection={connection}
            hasInternalFallback={hasInternalFallback}
            defaultDestination={defaultDestination}
          />
        </li>

        {/* Obsidian Local-First Strategy Card */}
        <li className="flex flex-col gap-4 rounded-xl border border-border-default bg-bg-elevated p-6 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded bg-purple-500/10 p-1 text-purple-400 dark:bg-purple-500/20">
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                </span>
                <h2 className="text-lg font-semibold text-text-primary">Obsidian (Local-First Sync)</h2>
              </div>
              <p className="text-sm text-text-secondary leading-relaxed">
                Save voice notes and action tasks directly into your local Obsidian Vault. No cloud databases required — keep your thoughts secure, private, and offline-accessible.
              </p>
            </div>
            <span className="inline-flex items-center rounded-full border border-success/30 bg-success/15 px-2.5 py-0.5 text-xs font-semibold text-success font-mono">
              Ready
            </span>
          </div>

          <div className="border-t border-border-default/40 pt-4 mt-1 flex flex-col gap-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted font-mono">
              Local Vault Strategy
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-lg bg-bg-subtle/40 border border-border-default/50 p-4 flex flex-col gap-2">
                <div className="font-semibold text-xs text-text-primary uppercase tracking-wide font-mono flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-purple-500" />
                  Option A: Obsidian URI Scheme
                </div>
                <p className="text-xs text-text-muted leading-relaxed">
                  Export notes on-the-fly using secure deep-linking protocol. When review is complete, click <strong>Export to Obsidian</strong> to instantly write the markdown file to your local vault.
                </p>
                <div className="mt-2 text-[10px] text-text-muted font-mono bg-bg-elevated/45 p-2 rounded border border-border-default/30">
                  obsidian://new?vault=VaultName&amp;name=Title&amp;content=Body
                </div>
              </div>

              <div className="rounded-lg bg-bg-subtle/40 border border-border-default/50 p-4 flex flex-col gap-2">
                <div className="font-semibold text-xs text-text-primary uppercase tracking-wide font-mono flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Option B: Local Markdown Archive
                </div>
                <p className="text-xs text-text-muted leading-relaxed">
                  Download raw notes in clean frontmatter-formatted markdown. Drag the downloaded files into your vault directory to build a local, linked semantic diary of voice entries.
                </p>
                <div className="mt-2 text-[10px] text-text-muted font-mono bg-bg-elevated/45 p-2 rounded border border-border-default/30">
                  ---<br/>
                  date: YYYY-MM-DD<br/>
                  tags: [voice-note, tasks]<br/>
                  ---
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-border-default/50 bg-bg-subtle/20 p-4">
              <h4 className="text-xs font-semibold text-text-primary mb-1">How to setup:</h4>
              <ol className="list-decimal pl-4 text-xs text-text-secondary flex flex-col gap-1 leading-relaxed">
                <li>Note the name of your local Obsidian Vault (e.g. <code>PersonalVault</code>).</li>
                <li>Go to the <Link href="/app/destinations" className="underline text-accent">Destinations page</Link> and select <strong>Add Destination</strong>.</li>
                <li>Choose <strong>Local Markdown / Obsidian</strong> and enter your Vault name and inbox folder pathway.</li>
                <li>Your voice notes will now present a one-click local-first save action!</li>
              </ol>
            </div>
          </div>
        </li>

        {COMING_SOON.map((c) => (
          <li
            key={c.name}
            className="flex flex-col gap-3 rounded-xl border border-border-default bg-bg-elevated p-5 shadow-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h2 className="text-lg font-semibold text-text-primary">
                  {c.name}
                </h2>
                <p className="text-sm text-text-secondary">{c.description}</p>
              </div>
              <span className="inline-flex items-center rounded-full border border-border-default bg-bg-subtle px-2.5 py-0.5 text-xs font-medium text-text-secondary">
                Coming soon
              </span>
            </div>
          </li>
        ))}
      </ul>

      <p className="text-xs text-text-muted">
        Need help connecting?{' '}
        <Link href="/app/destinations" className="underline hover:text-text-primary transition-colors">
          Manage destinations
        </Link>{' '}
        once your workspace is connected.
      </p>
    </main>
  );
}
