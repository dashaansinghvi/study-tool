'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import InlineDestinationPicker from '@/components/InlineDestinationPicker';

export type NotionConnection = {
  id: string;
  workspaceId: string | null;
  workspaceName: string | null;
  workspaceIcon: string | null;
  botId: string | null;
  connectedAt: string;
};

export type DefaultDestinationSummary = {
  id: string;
  name: string;
  destination_type: 'page' | 'database';
  default_export_mode: 'create_new' | 'append';
};

type Status =
  | { kind: 'idle' }
  | { kind: 'pending'; label: string }
  | { kind: 'error'; message: string };

export default function NotionConnectionCard({
  connection,
  hasInternalFallback,
  defaultDestination,
}: {
  connection: NotionConnection | null;
  hasInternalFallback: boolean;
  defaultDestination: DefaultDestinationSummary | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [pickerOpen, setPickerOpen] = useState(false);

  const busy = isPending || status.kind === 'pending';

  const disconnect = async () => {
    if (!connection) return;
    if (
      !confirm(
        'Disconnect Notion? Your destinations will remain, but you will need to reconnect to export.',
      )
    ) {
      return;
    }
    setStatus({ kind: 'pending', label: 'Disconnecting…' });
    try {
      const res = await fetch('/api/integrations/notion/disconnect', { method: 'POST' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.error?.message ?? `Disconnect failed (${res.status}).`);
      }
      setStatus({ kind: 'idle' });
      startTransition(() => router.refresh());
    } catch (err) {
      setStatus({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Disconnect failed.',
      });
    }
  };

  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
            Notion
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Export processed notes to a Notion page or database.
          </p>
        </div>
        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
            connection
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
              : hasInternalFallback
                ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200'
                : 'border-zinc-300 bg-zinc-100 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
          }`}
        >
          {connection
            ? 'Connected'
            : hasInternalFallback
              ? 'Demo fallback available'
              : 'Not connected'}
        </span>
      </div>

      {connection ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm dark:border-zinc-800 dark:bg-zinc-900/40">
            {connection.workspaceIcon ? (
              connection.workspaceIcon.startsWith('http') ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={connection.workspaceIcon}
                  alt=""
                  className="h-8 w-8 rounded"
                />
              ) : (
                <span className="text-2xl leading-none">
                  {connection.workspaceIcon}
                </span>
              )
            ) : (
              <span className="inline-flex h-8 w-8 items-center justify-center rounded bg-zinc-200 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                N
              </span>
            )}
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-50">
                {connection.workspaceName ?? 'Notion workspace'}
              </span>
              <span className="text-xs text-zinc-500">
                Connected · workspace token stored encrypted
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/app/destinations"
              className="inline-flex items-center rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
            >
              Manage destinations
            </Link>
            <button
              type="button"
              onClick={disconnect}
              disabled={busy}
              className="rounded-md border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/40"
            >
              {busy ? 'Disconnecting…' : 'Disconnect'}
            </button>
          </div>

          <div className="flex flex-col gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">
                Default destination
              </h3>
              {!pickerOpen && (
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
                >
                  {defaultDestination ? 'Add another destination' : 'Add destination'}
                </button>
              )}
            </div>

            {defaultDestination ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm dark:border-zinc-800 dark:bg-zinc-900/40">
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-medium text-zinc-900 dark:text-zinc-50">
                      {defaultDestination.name}
                    </span>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300">
                      Default
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                    <span>{defaultDestination.destination_type}</span>
                    <span>·</span>
                    <span>
                      {defaultDestination.default_export_mode === 'append'
                        ? 'Append'
                        : 'Create new'}
                    </span>
                  </div>
                </div>
                <Link
                  href="/app/destinations"
                  className="text-xs font-medium text-zinc-700 underline-offset-2 hover:underline dark:text-zinc-300"
                >
                  Manage
                </Link>
              </div>
            ) : (
              <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                Choose where confirmed voice notes should be exported
                automatically.
              </p>
            )}

            {pickerOpen && (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-zinc-500">
                    Search Notion or paste a page/database ID.
                  </span>
                  <button
                    type="button"
                    onClick={() => setPickerOpen(false)}
                    className="text-xs text-zinc-500 underline-offset-2 hover:text-zinc-900 hover:underline dark:hover:text-zinc-50"
                  >
                    Cancel
                  </button>
                </div>
                <InlineDestinationPicker
                  hasExistingDefault={Boolean(defaultDestination)}
                  onClose={() => setPickerOpen(false)}
                />
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Authorize VoiceBridge to access the Notion pages and databases you
            choose. We only store an encrypted access token — your password
            never touches our servers.
          </p>
          {hasInternalFallback && (
            <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              A shared demo Notion integration is configured — exports will
              fall back to it until you connect your own workspace.
            </p>
          )}
          <div>
            <a
              href="/api/integrations/notion/start"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-md bg-zinc-900 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              Connect Notion
            </a>
          </div>
        </div>
      )}

      {status.kind === 'error' && (
        <p
          role="alert"
          className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
        >
          {status.message}
        </p>
      )}
    </>
  );
}
