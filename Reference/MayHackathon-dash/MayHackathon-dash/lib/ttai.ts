import 'server-only';

// ToughTongueAI server client — voice-first conversational scenario.
//
// The user-facing flow is NOT a passive transcript. The TTAI scenario
// "VoiceBridge" (see docs/toughtongue-scenario.md) interviews the user:
//   what to capture, where to send it, add date?, extract tasks?, confirm?
//
// When session.complete fires, the TTAI session contains a multi-turn
// transcript and (when the scenario was configured to emit structured
// output) the structured fields the agent collected.
//
// TODO(verify): the exact session-retrieval endpoint, auth header shape,
// and response body for ToughTongueAI are NOT confirmed yet. The path
// constant below is a placeholder. Do NOT treat fetchSession() as wired
// to a real endpoint until we've tested it against a live TTAI account.

const TTAI_BASE_URL =
  process.env.TTAI_BASE_URL ?? 'https://app.toughtongueai.com/api';

export function isConfigured(): boolean {
  return Boolean(process.env.TTAI_API_KEY);
}

/**
 * Structured fields the VoiceBridge scenario is configured to emit at
 * session.complete (see docs/toughtongue-scenario.md). All optional — the
 * scenario may fail to emit them, in which case the backend extracts the
 * same shape from `transcript` later (not in this lib).
 */
export type TTAIStructuredFields = {
  note_content?: string;
  destination_provider?: 'notion' | 'other';
  destination_name?: string | null;
  add_date?: boolean;
  extract_tasks?: boolean;
  confirmed?: boolean;
};

/**
 * Normalized shape the rest of the app consumes. fetchSession() returns this
 * (when wired). /api/sessions/ingest persists `transcript` to sessions.transcript
 * and `structuredFields` + `raw` to sessions.raw.
 */
export type TTAISession = {
  sessionId: string;
  scenarioId: string | null;
  transcript: string;             // full multi-turn conversation as text
  language: string | null;
  durationSeconds: number | null;
  structuredFields: TTAIStructuredFields | null;
  raw: Record<string, unknown>;   // full provider payload, for debug
};

/**
 * Fetch a completed TTAI session by id. NOT implemented against a real
 * endpoint yet — see TODO(verify) above. Throws so callers don't accidentally
 * treat a stub as success.
 */
export async function fetchSession(sessionId: string): Promise<TTAISession> {
  void sessionId;
  void TTAI_BASE_URL;
  throw new Error(
    'lib/ttai.fetchSession is not implemented. TODO(verify) the TTAI session ' +
      'endpoint and response shape before calling this. Use ENABLE_DEMO_FALLBACK=true ' +
      'in the meantime.',
  );
}

export const TTAI_BASE = TTAI_BASE_URL;
