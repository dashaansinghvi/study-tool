'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import CreateNotionDatabaseTab from '@/components/CreateNotionDatabaseTab';

type SearchResult = {
  id: string;
  type: 'page' | 'database';
  title: string;
  url: string;
  icon: string | null;
  demo?: boolean;
};

type Status =
  | { kind: 'idle' }
  | { kind: 'pending'; label: string }
  | { kind: 'error'; message: string }
  | { kind: 'success'; message: string };

type Mode = 'search' | 'paste' | 'create';

// Compact destination-add UI for the Extensions Notion card. Mirrors the
// Search + Paste-ID flows in components/DestinationsManager.tsx but skips
// the destinations list view (Extensions is about adding, not managing).
// Posts to /api/destinations and refreshes the server component on
// success so the parent's Default-destination preview re-renders without
// a full page reload.
export default function InlineDestinationPicker({
  hasExistingDefault,
  onClose,
}: {
  hasExistingDefault: boolean;
  onClose?: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [mode, setMode] = useState<Mode>('search');

  // Search state
  const [query, setQuery] = useState('');
  const [searchType, setSearchType] = useState<'all' | 'page' | 'database'>('all');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<SearchResult | null>(null);
  const [searchName, setSearchName] = useState('');
  const [searchIsDefault, setSearchIsDefault] = useState(!hasExistingDefault);
  const [searchMode, setSearchMode] = useState<'create_new' | 'append'>('create_new');

  // Paste state
  const [pasteName, setPasteName] = useState('');
  const [pasteType, setPasteType] = useState<'page' | 'database'>('page');
  const [pasteId, setPasteId] = useState('');
  const [pasteIsDefault, setPasteIsDefault] = useState(!hasExistingDefault);
  const [pasteMode, setPasteMode] = useState<'create_new' | 'append'>('create_new');

  const busy = isPending || status.kind === 'pending';

  const runSearch = async () => {
    setSearching(true);
    setHasSearched(true);
    setSelected(null);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (searchType !== 'all') params.set('type', searchType);
      const res = await fetch(`/api/notion/search?${params.toString()}`, {
        method: 'GET',
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? `Search failed (${res.status}).`);
      }
      setResults((json.results ?? []) as SearchResult[]);
      setStatus({ kind: 'idle' });
    } catch (err) {
      setResults([]);
      setStatus({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Notion search failed.',
      });
    } finally {
      setSearching(false);
    }
  };

  const addFromSearch = async () => {
    if (!selected) return;
    const name = searchName.trim() || selected.title;
    const effectiveMode: 'create_new' | 'append' =
      selected.type === 'database' ? 'create_new' : searchMode;
    setStatus({ kind: 'pending', label: 'Adding destination…' });
    try {
      const res = await fetch('/api/destinations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: 'notion',
          name,
          destination_type: selected.type,
          external_id: selected.id,
          is_default: searchIsDefault,
          default_export_mode: effectiveMode,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? `Add failed (${res.status}).`);
      }
      setSelected(null);
      setSearchName('');
      setSearchIsDefault(false);
      setSearchMode('create_new');
      setStatus({ kind: 'success', message: `Added "${name}".` });
      startTransition(() => {
        router.refresh();
        onClose?.();
      });
    } catch (err) {
      setStatus({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Add failed.',
      });
    }
  };

  const addFromPaste = async () => {
    const name = pasteName.trim();
    const externalId = pasteId.trim();
    if (!name || !externalId) {
      setStatus({ kind: 'error', message: 'Name and ID are both required.' });
      return;
    }
    const effectiveMode: 'create_new' | 'append' =
      pasteType === 'database' ? 'create_new' : pasteMode;
    setStatus({ kind: 'pending', label: 'Adding destination…' });
    try {
      const res = await fetch('/api/destinations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: 'notion',
          name,
          destination_type: pasteType,
          external_id: externalId,
          is_default: pasteIsDefault,
          default_export_mode: effectiveMode,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? `Add failed (${res.status}).`);
      }
      setPasteName('');
      setPasteId('');
      setPasteType('page');
      setPasteIsDefault(false);
      setPasteMode('create_new');
      setStatus({ kind: 'success', message: `Added "${name}".` });
      startTransition(() => {
        router.refresh();
        onClose?.();
      });
    } catch (err) {
      setStatus({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Add failed.',
      });
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900/40">
      <div className="flex gap-1 rounded-lg bg-zinc-100 p-1 text-xs dark:bg-zinc-900">
        <button
          type="button"
          onClick={() => setMode('search')}
          className={`flex-1 rounded-md px-3 py-1.5 font-medium transition-colors ${
            mode === 'search'
              ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-zinc-50'
              : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-50'
          }`}
        >
          Search Notion
        </button>
        <button
          type="button"
          onClick={() => setMode('paste')}
          className={`flex-1 rounded-md px-3 py-1.5 font-medium transition-colors ${
            mode === 'paste'
              ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-zinc-50'
              : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-50'
          }`}
        >
          Paste ID
        </button>
        <button
          type="button"
          onClick={() => setMode('create')}
          className={`flex-1 rounded-md px-3 py-1.5 font-medium transition-colors ${
            mode === 'create'
              ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-zinc-50'
              : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-50'
          }`}
        >
          Create database
        </button>
      </div>

      {mode === 'create' ? (
        <CreateNotionDatabaseTab
          hasExistingDefault={hasExistingDefault}
          onCreated={(name) => {
            setStatus({ kind: 'success', message: `Created "${name}".` });
            startTransition(() => {
              router.refresh();
              onClose?.();
            });
          }}
        />
      ) : mode === 'search' ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-1 flex-col gap-1 text-xs text-zinc-600 dark:text-zinc-400">
              Query
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. Inbox"
                disabled={busy || searching}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    runSearch();
                  }
                }}
                className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50 dark:focus:border-zinc-50"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-zinc-600 dark:text-zinc-400">
              Type
              <select
                value={searchType}
                onChange={(e) =>
                  setSearchType(e.target.value as 'all' | 'page' | 'database')
                }
                disabled={busy || searching}
                className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
              >
                <option value="all">All</option>
                <option value="page">Pages</option>
                <option value="database">Databases</option>
              </select>
            </label>
            <button
              type="button"
              onClick={runSearch}
              disabled={busy || searching}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {searching ? 'Searching…' : 'Search'}
            </button>
          </div>

          {hasSearched && !searching && results.length === 0 && (
            <NoSearchResults type={searchType} />
          )}

          {results.length > 0 && (
            <ul className="flex flex-col gap-1.5">
              {results.map((r) => {
                const isSelected = selected?.id === r.id;
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelected(r);
                        if (!searchName.trim()) setSearchName(r.title);
                      }}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left transition-colors ${
                        isSelected
                          ? 'border-zinc-900 bg-zinc-50 dark:border-zinc-50 dark:bg-zinc-900'
                          : 'border-zinc-200 bg-white hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-600'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        {r.icon && (
                          <span className="text-base leading-none">{r.icon}</span>
                        )}
                        <span className="truncate text-sm text-zinc-900 dark:text-zinc-50">
                          {r.title}
                        </span>
                        {r.demo && (
                          <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                            demo
                          </span>
                        )}
                      </div>
                      <span className="shrink-0 rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                        {r.type}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {selected && (
            <div className="flex flex-col gap-2">
              <label className="flex flex-col gap-1 text-xs text-zinc-600 dark:text-zinc-400">
                Name (shown in the picker)
                <input
                  type="text"
                  value={searchName}
                  onChange={(e) => setSearchName(e.target.value)}
                  disabled={busy}
                  className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50 dark:focus:border-zinc-50"
                />
              </label>
              <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={searchIsDefault}
                  onChange={(e) => setSearchIsDefault(e.target.checked)}
                  disabled={busy}
                />
                Set as default
              </label>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-zinc-600 dark:text-zinc-400">
                  Default export mode
                </span>
                <ExportModeToggle
                  value={selected.type === 'database' ? 'create_new' : searchMode}
                  onChange={setSearchMode}
                  disableAppend={selected.type === 'database'}
                  disabled={busy}
                />
                {selected.type === 'database' && (
                  <span className="text-[11px] text-zinc-500">
                    Databases always create a new row per export.
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={addFromSearch}
                disabled={busy || !searchName.trim()}
                className="self-start rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                Add destination
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-xs text-zinc-600 dark:text-zinc-400">
            Name
            <input
              type="text"
              value={pasteName}
              onChange={(e) => setPasteName(e.target.value)}
              placeholder="e.g. Inbox"
              disabled={busy}
              className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50 dark:focus:border-zinc-50"
            />
          </label>
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1 text-xs text-zinc-600 dark:text-zinc-400">
              Type
              <select
                value={pasteType}
                onChange={(e) => setPasteType(e.target.value as 'page' | 'database')}
                disabled={busy}
                className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
              >
                <option value="page">Page</option>
                <option value="database">Database</option>
              </select>
            </label>
            <label className="flex flex-1 flex-col gap-1 text-xs text-zinc-600 dark:text-zinc-400">
              External ID (Notion page or database ID)
              <input
                type="text"
                value={pasteId}
                onChange={(e) => setPasteId(e.target.value)}
                placeholder="e.g. 11111111-2222-3333-4444-555555555555"
                disabled={busy}
                className="rounded-md border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-zinc-900 outline-none focus:border-zinc-900 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50 dark:focus:border-zinc-50"
              />
            </label>
          </div>
          <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              checked={pasteIsDefault}
              onChange={(e) => setPasteIsDefault(e.target.checked)}
              disabled={busy}
            />
            Set as default
          </label>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-zinc-600 dark:text-zinc-400">
              Default export mode
            </span>
            <ExportModeToggle
              value={pasteType === 'database' ? 'create_new' : pasteMode}
              onChange={setPasteMode}
              disableAppend={pasteType === 'database'}
              disabled={busy}
            />
            {pasteType === 'database' && (
              <span className="text-[11px] text-zinc-500">
                Databases always create a new row per export.
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={addFromPaste}
            disabled={busy || !pasteName.trim() || !pasteId.trim()}
            className="self-start rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            Add destination
          </button>
        </div>
      )}

      {status.kind === 'pending' && (
        <p className="text-xs text-zinc-500" role="status">
          {status.label}
        </p>
      )}
      {status.kind === 'success' && (
        <p
          className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
          role="status"
        >
          {status.message}
        </p>
      )}
      {status.kind === 'error' && (
        <p
          className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
          role="alert"
        >
          {status.message}
        </p>
      )}
    </div>
  );
}

function NoSearchResults({ type }: { type: 'all' | 'page' | 'database' }) {
  if (type === 'database') {
    return (
      <div className="flex flex-col gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
        <p>
          <strong>New database not showing?</strong> Open the database in
          Notion → ⋯ menu → Add connections → VoiceBridge. Then click Search
          again. You can also paste the database ID.
        </p>
        <p className="text-[11px] text-amber-800 dark:text-amber-200/80">
          Don&apos;t have a database yet? Switch to the <strong>Create
          database</strong> tab to make one under an accessible Notion page.
        </p>
      </div>
    );
  }
  const body =
    type === 'page'
      ? 'VoiceBridge can only see pages you granted access to. Open the page in Notion → ⋯ menu → Add connections → VoiceBridge, then search again.'
      : 'VoiceBridge can only see Notion pages and databases you granted access to. In Notion, open the page or database → ⋯ menu → Add connections → VoiceBridge. You can also paste the page or database ID.';
  return (
    <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
      No results. {body}
    </p>
  );
}

function ExportModeToggle({
  value,
  onChange,
  disableAppend,
  disabled,
}: {
  value: 'create_new' | 'append';
  onChange: (m: 'create_new' | 'append') => void;
  disableAppend?: boolean;
  disabled?: boolean;
}) {
  const btn = (
    mode: 'create_new' | 'append',
    label: string,
    disabledMode: boolean,
  ) => (
    <button
      type="button"
      onClick={() => onChange(mode)}
      disabled={disabled || disabledMode}
      title={
        disabledMode && mode === 'append'
          ? 'Append is not supported for databases.'
          : undefined
      }
      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
        value === mode
          ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-zinc-50'
          : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-50'
      } disabled:cursor-not-allowed disabled:opacity-50`}
    >
      {label}
    </button>
  );
  return (
    <div className="inline-flex gap-1 self-start rounded-lg bg-zinc-100 p-1 dark:bg-zinc-900">
      {btn('create_new', 'Create new', false)}
      {btn('append', 'Append', !!disableAppend)}
    </div>
  );
}
