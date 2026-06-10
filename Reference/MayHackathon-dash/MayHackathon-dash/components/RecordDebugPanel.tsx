'use client';

import { useEffect, useState } from 'react';

type DebugSnapshot = {
  current_user_id: string | null;
  current_user_email: string | null;
  latest_note_id: string | null;
  latest_note_title: string | null;
  latest_note_created_at: string | null;
  notes_count_last_30_min: number;
  active_capture_open: boolean;
  active_capture_id: string | null;
  active_capture_expires_at: string | null;
};

type CaptureTokenResult = {
  fetched: 'pending' | 'yes' | 'no';
  length: number | null;
  activeCaptureRegistered: boolean | null;
  activeCaptureExpiresAt: string | null;
};

// Debug panel rendered on /app/record?debug=1.
//
// Pulls the cookie-authenticated diagnostic from
// /api/voicebridge/debug-latest plus the local token fetch result
// from /api/voicebridge/capture-token so an operator can answer
// the four "did the chain work?" questions:
//   1. Did /app/record fetch a capture token? (yes/no, no full value)
//   2. Is the ToughTongue iframe URL annotated with vb_session? (yes/no)
//   3. Did a ToughTongue-sourced note land in my account in the last
//      30 minutes? (count + latest)
//   4. What is my current user_id/email as Supabase sees me right now?
export default function RecordDebugPanel() {
  const [tokenResult, setTokenResult] = useState<CaptureTokenResult>({
    fetched: 'pending',
    length: null,
    activeCaptureRegistered: null,
    activeCaptureExpiresAt: null,
  });
  const [snapshot, setSnapshot] = useState<DebugSnapshot | null>(null);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const r = await fetch('/api/voicebridge/capture-token', {
          credentials: 'include',
        });
        if (cancelled) return;
        if (!r.ok) {
          setTokenResult({
            fetched: 'no',
            length: null,
            activeCaptureRegistered: null,
            activeCaptureExpiresAt: null,
          });
          return;
        }
        const json = await r.json();
        const fetched =
          typeof json?.token === 'string' && json.token.length > 0 ? 'yes' : 'no';
        setTokenResult({
          fetched,
          length: fetched === 'yes' ? json.token.length : null,
          activeCaptureRegistered:
            typeof json?.active_capture_registered === 'boolean'
              ? json.active_capture_registered
              : null,
          activeCaptureExpiresAt:
            typeof json?.active_capture_expires_at === 'string'
              ? json.active_capture_expires_at
              : null,
        });
      } catch {
        if (!cancelled) {
          setTokenResult({
            fetched: 'no',
            length: null,
            activeCaptureRegistered: null,
            activeCaptureExpiresAt: null,
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const r = await fetch('/api/voicebridge/debug-latest', {
          credentials: 'include',
          cache: 'no-store',
        });
        if (cancelled) return;
        if (!r.ok) {
          const json = await r.json().catch(() => ({}));
          setSnapshotError(json?.error?.message ?? `HTTP ${r.status}`);
          return;
        }
        const json = (await r.json()) as DebugSnapshot;
        setSnapshot(json);
        setSnapshotError(null);
      } catch (err) {
        if (!cancelled) {
          setSnapshotError(err instanceof Error ? err.message : 'fetch failed');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshTick]);

  return (
    <aside
      role="status"
      className="rounded-xl border border-amber-300 bg-amber-50 p-4 font-mono text-[11px] leading-relaxed text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100 w-full"
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="font-bold uppercase tracking-[0.18em]">
          Debug · voice capture chain
        </span>
        <button
          type="button"
          onClick={() => setRefreshTick((t) => t + 1)}
          className="rounded border border-amber-300 px-2 py-0.5 text-[10px] uppercase tracking-wider hover:bg-amber-100/40 dark:border-amber-700 dark:hover:bg-amber-900/40"
        >
          Refresh
        </button>
      </div>
      <ul className="flex flex-col gap-1">
        <li>
          capture_token_fetched: <strong>{tokenResult.fetched}</strong>
          {tokenResult.length !== null && (
            <span className="ml-2 opacity-70">(len={tokenResult.length})</span>
          )}
        </li>
        <li>
          iframe_includes_vb_session:{' '}
          <strong>{tokenResult.fetched === 'yes' ? 'yes' : 'no'}</strong>
        </li>
        <li>
          active_capture_registered:{' '}
          <strong>
            {tokenResult.activeCaptureRegistered === null
              ? '(unknown)'
              : tokenResult.activeCaptureRegistered
                ? 'yes'
                : 'no'}
          </strong>
        </li>
        <li>
          active_capture_expires_at:{' '}
          <strong>{tokenResult.activeCaptureExpiresAt ?? '(none)'}</strong>
        </li>
        {snapshotError && (
          <li>
            debug_latest_error: <strong>{snapshotError}</strong>
          </li>
        )}
        {snapshot && (
          <>
            <li>
              current_user_id:{' '}
              <strong className="break-all">
                {snapshot.current_user_id ?? '(none)'}
              </strong>
            </li>
            <li>
              current_user_email:{' '}
              <strong>{snapshot.current_user_email ?? '(none)'}</strong>
            </li>
            <li>
              active_capture_open_for_user:{' '}
              <strong>{snapshot.active_capture_open ? 'yes' : 'no'}</strong>
            </li>
            <li>
              latest_toughtongue_note_id:{' '}
              <strong className="break-all">
                {snapshot.latest_note_id ?? '(none)'}
              </strong>
            </li>
            <li>
              latest_toughtongue_note_title:{' '}
              <strong>{snapshot.latest_note_title ?? '(none)'}</strong>
            </li>
            <li>
              latest_toughtongue_note_created_at:{' '}
              <strong>{snapshot.latest_note_created_at ?? '(none)'}</strong>
            </li>
            <li>
              toughtongue_notes_last_30_min:{' '}
              <strong>{snapshot.notes_count_last_30_min}</strong>
            </li>
          </>
        )}
      </ul>
      <div className="mt-2 flex flex-col gap-1 text-[10px] opacity-80">
        <p>
          <code>binding_mode</code> meaning on intake responses /
          <code>[voicebridge:intake]</code> logs:
        </p>
        <ul className="list-disc pl-4">
          <li>
            <code>token</code> — vb_session was forwarded; multi-user safe.
          </li>
          <li>
            <code>active_capture</code> — hackathon fallback worked: only
            one tester was capturing, so the note bound to that user.
          </li>
          <li>
            <code>demo</code> — fell all the way back to
            <code> TTAI_DEMO_USER_EMAIL</code>; note is not in this
            user&apos;s account.
          </li>
        </ul>
        <p>
          If the next intake returns <code>multiple_active_captures</code>:
          two testers ran <code>/app/record</code> in the same 10-minute
          window. Only one tester at a time when using the
          <code> active_capture</code> fallback.
        </p>
      </div>
    </aside>
  );
}
