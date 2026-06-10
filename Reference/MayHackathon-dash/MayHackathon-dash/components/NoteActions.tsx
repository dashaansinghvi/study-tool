'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';

type Destination = {
  id: string;
  name: string;
  destination_type: 'page' | 'database';
  is_default: boolean;
  default_export_mode: 'create_new' | 'append';
};

type Props = {
  noteId: string;
  status: 'draft' | 'processing' | 'processed' | 'error';
  hasExport: boolean;
  destinations: Destination[];
};

type ActionState =
  | { kind: 'idle' }
  | { kind: 'running'; label: string }
  | { kind: 'error'; message: string }
  | { kind: 'success'; message: string };

export default function NoteActions({ noteId, status, hasExport, destinations }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [state, setState] = useState<ActionState>({ kind: 'idle' });
  // Default to the user's marked-default destination if one exists. Otherwise
  // require an explicit selection — we don't silently pick the first row.
  const initialSelection = destinations.find((d) => d.is_default)?.id ?? '';
  const [destinationId, setDestinationId] = useState<string>(initialSelection);
  // `override` = an explicit per-export choice. When null, we follow the
  // destination's default_export_mode. Resetting the override when the user
  // switches destinations uses React's "store previous prop in state" pattern
  // — avoids the cascading-render trap of doing it in an effect.
  const [override, setOverride] = useState<'create_new' | 'append' | null>(null);
  const [lastDestinationId, setLastDestinationId] = useState<string>(initialSelection);
  if (lastDestinationId !== destinationId) {
    setLastDestinationId(destinationId);
    setOverride(null);
  }

  const selectedDestination = destinations.find((d) => d.id === destinationId) ?? null;
  const appendForbidden = selectedDestination?.destination_type === 'database';
  const computedDefault = selectedDestination?.default_export_mode ?? 'create_new';
  const exportMode: 'create_new' | 'append' = appendForbidden
    ? 'create_new'
    : (override ?? computedDefault);
  const setExportMode = (m: 'create_new' | 'append') => setOverride(m);

  const busy = isPending || state.kind === 'running';

  const callProcess = async (regenerate: boolean) => {
    setState({ kind: 'running', label: regenerate ? 'Re-processing…' : 'Processing…' });
    try {
      const res = await fetch(`/api/notes/${noteId}/process`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ regenerate }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? `Process failed (${res.status}).`);
      }
      const model = json?.note?.model ? ` (${json.note.model})` : '';
      setState({ kind: 'success', message: `Processed${model}.` });
      startTransition(() => router.refresh());
    } catch (err) {
      setState({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Process failed.',
      });
    }
  };

  const callExport = async () => {
    if (!destinationId) {
      setState({ kind: 'error', message: 'Pick a destination first.' });
      return;
    }
    setState({ kind: 'running', label: 'Exporting…' });
    try {
      const res = await fetch(`/api/notes/${noteId}/export`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ destinationId, mode: exportMode }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? `Export failed (${res.status}).`);
      }
      const exportStatus = json?.export?.status ?? 'unknown';
      const isDemo = json?.export?.demo_mode === true;
      const modeLabel = exportMode === 'append' ? 'appended' : 'new page';
      setState({
        kind: 'success',
        message: isDemo
          ? `Demo preview saved (${exportStatus} · ${modeLabel}).`
          : `Exported (${exportStatus} · ${modeLabel}).`,
      });
      startTransition(() => router.refresh());
    } catch (err) {
      setState({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Export failed.',
      });
    }
  };

  const canProcess = status !== 'processing';
  const processLabel =
    status === 'processed'
      ? 'Re-process note'
      : status === 'error'
        ? 'Retry process'
        : 'Process note';
  const showRegenerate = status === 'processed';
  const exportDisabled = busy || status !== 'processed' || !destinationId;
  const exportTitle =
    status !== 'processed'
      ? 'Process the note before exporting.'
      : !destinationId
        ? 'Pick a destination first.'
        : `Export to ${destinations.find((d) => d.id === destinationId)?.name ?? 'destination'}`;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => callProcess(showRegenerate)}
          disabled={!canProcess || busy}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          {processLabel}
        </button>

        {destinations.length === 0 ? (
          <Link
            href="/app/destinations"
            className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900 transition-colors hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200 dark:hover:bg-amber-900/40"
          >
            Add a destination to export →
          </Link>
        ) : (
          <>
            <label className="sr-only" htmlFor="export-destination">
              Destination
            </label>
            <select
              id="export-destination"
              value={destinationId}
              onChange={(e) => setDestinationId(e.target.value)}
              disabled={busy}
              className="rounded-md border border-zinc-300 bg-white px-2 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
            >
              <option value="">Select destination…</option>
              {destinations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.destination_type}){d.is_default ? ' · default' : ''}
                </option>
              ))}
            </select>
            <div className="inline-flex gap-1 rounded-lg bg-zinc-100 p-1 text-xs dark:bg-zinc-900">
              <button
                type="button"
                onClick={() => setExportMode('create_new')}
                disabled={busy}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                  exportMode === 'create_new'
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-zinc-50'
                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-50'
                }`}
              >
                Create new
              </button>
              <button
                type="button"
                onClick={() => setExportMode('append')}
                disabled={busy || appendForbidden}
                title={
                  appendForbidden
                    ? 'Append is not supported for databases.'
                    : undefined
                }
                className={`rounded-md px-2.5 py-1 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                  exportMode === 'append'
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-zinc-50'
                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-50'
                }`}
              >
                Append
              </button>
            </div>
            <button
              type="button"
              onClick={callExport}
              disabled={exportDisabled}
              title={exportTitle}
              className="rounded-lg border border-zinc-900 px-4 py-2 text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-50 dark:text-zinc-50 dark:hover:bg-zinc-900"
            >
              {hasExport ? 'Re-export preview' : 'Export preview'}
            </button>
            <Link
              href="/app/destinations"
              className="text-xs text-zinc-500 underline hover:text-zinc-900 dark:hover:text-zinc-50"
            >
              Manage destinations
            </Link>
          </>
        )}
      </div>

      {state.kind === 'running' && (
        <p className="text-xs text-zinc-500" role="status">
          {state.label}
        </p>
      )}
      {state.kind === 'success' && (
        <p
          className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
          role="status"
        >
          {state.message}
        </p>
      )}
      {state.kind === 'error' && (
        <p
          className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
          role="alert"
        >
          {state.message}
        </p>
      )}
    </div>
  );
}
