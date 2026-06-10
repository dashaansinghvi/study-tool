'use client';

import { useState } from 'react';

type ParentPage = {
  id: string;
  title: string;
  url: string;
  icon: string | null;
};

type Status =
  | { kind: 'idle' }
  | { kind: 'pending'; label: string }
  | { kind: 'error'; message: string };

// "Create database" flow shared by InlineDestinationPicker (Extensions card)
// and DestinationsManager (/app/destinations). Lets a user pick a Notion
// page the VoiceBridge connection already has access to, name a new
// database, and create it under that page via POST /api/notion/create-database.
// On success the new destination row is handed back through onCreated so the
// caller can refresh + collapse its picker.
export default function CreateNotionDatabaseTab({
  hasExistingDefault,
  onCreated,
}: {
  hasExistingDefault: boolean;
  onCreated?: (destinationName: string) => void;
}) {
  const [parentQuery, setParentQuery] = useState('');
  const [parentResults, setParentResults] = useState<ParentPage[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [parent, setParent] = useState<ParentPage | null>(null);
  const [databaseName, setDatabaseName] = useState('');
  const [setAsDefault, setSetAsDefault] = useState(!hasExistingDefault);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  const busy = status.kind === 'pending';

  const searchPages = async () => {
    setSearching(true);
    setHasSearched(true);
    setParent(null);
    try {
      const params = new URLSearchParams({ type: 'page' });
      if (parentQuery.trim()) params.set('q', parentQuery.trim());
      const res = await fetch(`/api/notion/search?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? `Search failed (${res.status}).`);
      }
      const results = (json.results ?? []) as Array<{
        id: string;
        type: 'page' | 'database';
        title: string;
        url: string;
        icon: string | null;
      }>;
      // Filter to pages only — the API already does this when type=page is
      // honored, but be defensive in case demo results sneak a database in.
      setParentResults(
        results
          .filter((r) => r.type === 'page')
          .map((r) => ({
            id: r.id,
            title: r.title,
            url: r.url,
            icon: r.icon,
          })),
      );
      setStatus({ kind: 'idle' });
    } catch (err) {
      setParentResults([]);
      setStatus({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Page search failed.',
      });
    } finally {
      setSearching(false);
    }
  };

  const submit = async () => {
    if (!parent) {
      setStatus({ kind: 'error', message: 'Pick a parent page first.' });
      return;
    }
    const name = databaseName.trim();
    if (!name) {
      setStatus({ kind: 'error', message: 'Database name is required.' });
      return;
    }
    setStatus({ kind: 'pending', label: 'Creating database in Notion…' });
    try {
      const res = await fetch('/api/notion/create-database', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parent_page_id: parent.id,
          database_name: name,
          set_as_default: setAsDefault,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? `Create failed (${res.status}).`);
      }
      const dest = json.destination as { name: string } | undefined;
      const created = dest?.name ?? name;
      setParent(null);
      setParentQuery('');
      setParentResults([]);
      setHasSearched(false);
      setDatabaseName('');
      setStatus({ kind: 'idle' });
      onCreated?.(created);
    } catch (err) {
      setStatus({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Create failed.',
      });
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-[11px] leading-relaxed text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900/40 dark:text-zinc-300">
        VoiceBridge can create a database only inside a Notion page it already
        has access to. Pick the parent page first.
      </p>

      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-1 flex-col gap-1 text-xs text-zinc-600 dark:text-zinc-400">
          Parent page
          <input
            type="text"
            value={parentQuery}
            onChange={(e) => setParentQuery(e.target.value)}
            placeholder="Search pages…"
            disabled={busy || searching}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                searchPages();
              }
            }}
            className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50 dark:focus:border-zinc-50"
          />
        </label>
        <button
          type="button"
          onClick={searchPages}
          disabled={busy || searching}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          {searching ? 'Searching…' : 'Search pages'}
        </button>
      </div>

      {hasSearched && !searching && parentResults.length === 0 && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          No pages found. VoiceBridge can only see pages you granted access
          to. Open the page in Notion → ⋯ menu → Add connections →
          VoiceBridge, then search again.
        </p>
      )}

      {parentResults.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {parentResults.map((p) => {
            const isSelected = parent?.id === p.id;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setParent(p)}
                  className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors ${
                    isSelected
                      ? 'border-zinc-900 bg-zinc-50 dark:border-zinc-50 dark:bg-zinc-900'
                      : 'border-zinc-200 bg-white hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-600'
                  }`}
                >
                  {p.icon && <span className="text-base leading-none">{p.icon}</span>}
                  <span className="truncate text-sm text-zinc-900 dark:text-zinc-50">
                    {p.title}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {parent && (
        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-1 text-xs text-zinc-600 dark:text-zinc-400">
            Database name
            <input
              type="text"
              value={databaseName}
              onChange={(e) => setDatabaseName(e.target.value)}
              placeholder="e.g. VoiceBridge inbox"
              disabled={busy}
              className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50 dark:focus:border-zinc-50"
            />
          </label>
          <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              checked={setAsDefault}
              onChange={(e) => setSetAsDefault(e.target.checked)}
              disabled={busy}
            />
            Set as default
          </label>
          <span className="text-[11px] text-zinc-500">
            Databases always create a new row per export.
          </span>
          <button
            type="button"
            onClick={submit}
            disabled={busy || !databaseName.trim()}
            className="self-start rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {busy ? 'Creating…' : 'Create database'}
          </button>
        </div>
      )}

      {status.kind === 'pending' && (
        <p className="text-xs text-zinc-500" role="status">
          {status.label}
        </p>
      )}
      {status.kind === 'error' && (
        <p
          className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs leading-relaxed text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
          role="alert"
        >
          {status.message}
        </p>
      )}
    </div>
  );
}
