'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

// TTAIRecorder — voice-agent CONTAINER.
//
// Not a passive recorder. This component embeds the ToughTongueAI scenario
// "VoiceBridge" (see docs/toughtongue-scenario.md). The agent does the
// asking; this component:
//   1. Renders the scenario iframe when NEXT_PUBLIC_TTAI_IFRAME_SRC is set
//      (preferred), or when NEXT_PUBLIC_TTAI_SCENARIO_ID is set (legacy
//      fallback that constructs the URL ourselves).
//   2. Listens defensively for session.complete via postMessage, only from
//      the iframe's own origin.
//   3. On completion, POSTs { source:'toughtongue', sessionId, transcript?,
//      structuredFields?, raw? } to /api/sessions/ingest.
//   4. Redirects to /app/notes/<id>.
//
// Important:
//   - TTAI_API_KEY is NEVER touched here. The browser only sees the
//     embed URL and (in legacy mode) the scenario id.
//   - The iframe src URL value is never written to logs.
//   - The ToughTongue postMessage event shape is not yet verified against a
//     real account; the listener accepts a few likely shapes and we'll
//     narrow once we test against a real session.

const IFRAME_SRC_ENV = process.env.NEXT_PUBLIC_TTAI_IFRAME_SRC;
const SCENARIO_ID = process.env.NEXT_PUBLIC_TTAI_SCENARIO_ID;

// Used only to build the fallback URL from a bare scenario id.
const TTAI_IFRAME_BASE =
  process.env.NEXT_PUBLIC_TTAI_IFRAME_BASE ?? 'https://app.toughtongueai.com';

type Structured = {
  note_content?: string;
  destination_provider?: 'notion' | 'other';
  destination_name?: string | null;
  add_date?: boolean;
  extract_tasks?: boolean;
  confirmed?: boolean;
};

type SessionCompletePayload = {
  sessionId: string;
  transcript?: string;
  structuredFields?: Structured;
  raw?: Record<string, unknown>;
};

type Status =
  | { kind: 'idle' }
  | { kind: 'conversing' }
  | { kind: 'submitting' }
  | { kind: 'error'; message: string };

type LastMessage = {
  origin: string;
  kind: string;
};

function resolveIframeSrc(): string | null {
  if (IFRAME_SRC_ENV && IFRAME_SRC_ENV.trim().length > 0) {
    return IFRAME_SRC_ENV;
  }
  if (SCENARIO_ID && SCENARIO_ID.trim().length > 0) {
    return `${TTAI_IFRAME_BASE.replace(/\/$/, '')}/scenarios/${encodeURIComponent(
      SCENARIO_ID,
    )}/embed`;
  }
  return null;
}

function resolveOrigin(src: string | null): string | null {
  if (!src) return null;
  try {
    return new URL(src).origin;
  } catch {
    return null;
  }
}

// Resolved once at module load — values derive from process.env, which is
// inlined at build time, so memoising per render is unnecessary.
const IFRAME_SRC = resolveIframeSrc();
const EXPECTED_ORIGIN = resolveOrigin(IFRAME_SRC);
const CONFIGURED = IFRAME_SRC !== null;

function describeMessage(data: unknown): string {
  if (!data || typeof data !== 'object') return typeof data;
  const d = data as Record<string, unknown>;
  if (typeof d.type === 'string') return d.type;
  if (typeof d.event === 'string') return d.event;
  return '(unlabeled object)';
}

function extractCompletion(data: unknown): SessionCompletePayload | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;

  const type = typeof d.type === 'string' ? d.type : null;
  const event = typeof d.event === 'string' ? d.event : null;
  const isComplete =
    type === 'session.complete' ||
    type === 'session_complete' ||
    event === 'session.complete' ||
    event === 'session_complete';
  if (!isComplete) return null;

  const payload =
    (typeof d.payload === 'object' && d.payload !== null
      ? (d.payload as Record<string, unknown>)
      : d) ?? {};

  const sessionId =
    typeof payload.sessionId === 'string'
      ? payload.sessionId
      : typeof payload.session_id === 'string'
        ? payload.session_id
        : typeof payload.id === 'string'
          ? payload.id
          : null;
  if (!sessionId) return null;

  const transcript =
    typeof payload.transcript === 'string' ? payload.transcript : undefined;

  const structuredRaw =
    (typeof payload.structuredFields === 'object' && payload.structuredFields
      ? payload.structuredFields
      : typeof payload.structured_fields === 'object' && payload.structured_fields
        ? payload.structured_fields
        : typeof payload.structured === 'object' && payload.structured
          ? payload.structured
          : null) as Record<string, unknown> | null;

  const structuredFields: Structured | undefined = structuredRaw
    ? {
        note_content:
          typeof structuredRaw.note_content === 'string'
            ? structuredRaw.note_content
            : undefined,
        destination_provider:
          structuredRaw.destination_provider === 'notion' ||
          structuredRaw.destination_provider === 'other'
            ? structuredRaw.destination_provider
            : undefined,
        destination_name:
          typeof structuredRaw.destination_name === 'string'
            ? structuredRaw.destination_name
            : structuredRaw.destination_name === null
              ? null
              : undefined,
        add_date:
          typeof structuredRaw.add_date === 'boolean'
            ? structuredRaw.add_date
            : undefined,
        extract_tasks:
          typeof structuredRaw.extract_tasks === 'boolean'
            ? structuredRaw.extract_tasks
            : undefined,
        confirmed:
          typeof structuredRaw.confirmed === 'boolean'
            ? structuredRaw.confirmed
            : undefined,
      }
    : undefined;

  return {
    sessionId,
    transcript,
    structuredFields,
    raw: payload,
  };
}

export default function TTAIRecorder() {
  const router = useRouter();

  const [status, setStatus] = useState<Status>(
    CONFIGURED ? { kind: 'conversing' } : { kind: 'idle' },
  );
  const [lastMessage, setLastMessage] = useState<LastMessage | null>(null);
  const [sessionIdDetected, setSessionIdDetected] = useState(false);

  // Guard against duplicate session.complete events firing twice.
  const submittedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!CONFIGURED) return;

    const submit = async (payload: SessionCompletePayload) => {
      if (submittedRef.current === payload.sessionId) return;
      submittedRef.current = payload.sessionId;
      setStatus({ kind: 'submitting' });
      try {
        const res = await fetch('/api/sessions/ingest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            source: 'toughtongue',
            sessionId: payload.sessionId,
            transcript: payload.transcript,
            structuredFields: payload.structuredFields,
            raw: payload.raw,
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(
            json?.error?.message ?? `Ingest failed (${res.status}).`,
          );
        }
        const noteId: string | undefined = json?.note?.id;
        if (!noteId) throw new Error('Ingest response missing note id.');
        router.push(`/app/notes/${noteId}`);
      } catch (err) {
        submittedRef.current = null;
        setStatus({
          kind: 'error',
          message: err instanceof Error ? err.message : 'Ingest failed.',
        });
      }
    };

    const onMessage = (event: MessageEvent) => {
      // Record every incoming message so the dev panel can show whether
      // postMessage traffic is reaching us at all. The full src value is
      // never logged or surfaced — only the resolved origin.
      setLastMessage({
        origin: event.origin,
        kind: describeMessage(event.data),
      });

      // Reject messages from origins we didn't embed.
      if (!EXPECTED_ORIGIN || event.origin !== EXPECTED_ORIGIN) return;
      const completion = extractCompletion(event.data);
      if (!completion) return;
      setSessionIdDetected(true);
      void submit(completion);
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [router]);

  const isDev = process.env.NODE_ENV === 'development';

  return (
    <div className="flex flex-col gap-3">
      {CONFIGURED ? (
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
          <iframe
            title="VoiceBridge — ToughTongueAI scenario"
            src={IFRAME_SRC ?? undefined}
            width="100%"
            frameBorder="0"
            // Microphone is the only capture VoiceBridge needs. The earlier
            // allowlist included `camera; display-capture`, which gave the
            // embedded scenario room to request video; product is voice-only
            // so we narrow the allowlist and never prompt for a camera.
            allow="microphone"
            className="block w-full h-[360px] sm:h-[623px]"
          />
        </div>
      ) : (
        <div
          data-testid="ttai-not-configured"
          className="flex flex-col gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <p className="font-medium">ToughTongue scenario not configured yet.</p>
          <p>
            Set{' '}
            <code className="font-mono text-xs">NEXT_PUBLIC_TTAI_IFRAME_SRC</code>{' '}
            in{' '}
            <code className="font-mono text-xs">.env.local</code> to the embed
            URL copied from the ToughTongueAI dashboard (see{' '}
            <code className="font-mono text-xs">docs/toughtongue-scenario.md</code>{' '}
            for the scenario prompt) and reload. Use the manual paste tab in
            the meantime.
          </p>
        </div>
      )}

      {status.kind === 'submitting' && (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Saving your note…
        </p>
      )}

      {status.kind === 'error' && (
        <div
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
        >
          <p className="font-medium">Could not save the session</p>
          <p className="mt-1 text-red-800 dark:text-red-300">
            {status.message}
          </p>
        </div>
      )}

      {isDev && (
        <div
          data-testid="ttai-dev-panel"
          className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 font-mono text-[11px] leading-relaxed text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
        >
          <p className="mb-1 text-zinc-500">TTAI dev panel</p>
          <p>iframe configured: {CONFIGURED ? 'yes' : 'no'}</p>
          <p>
            last message origin:{' '}
            <span className="text-zinc-900 dark:text-zinc-100">
              {lastMessage?.origin ?? '(none)'}
            </span>
          </p>
          <p>
            last message type/event:{' '}
            <span className="text-zinc-900 dark:text-zinc-100">
              {lastMessage?.kind ?? '(none)'}
            </span>
          </p>
          <p>sessionId detected: {sessionIdDetected ? 'yes' : 'no'}</p>
        </div>
      )}
    </div>
  );
}
