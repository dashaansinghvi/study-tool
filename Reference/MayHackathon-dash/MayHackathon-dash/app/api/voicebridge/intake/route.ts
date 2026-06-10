import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { apiError } from '@/lib/errors';
import { processNoteById } from '@/lib/process-note';
import { exportNoteToDestination } from '@/lib/export-note';
import {
  canCreateRun,
  estimateSecondsUsed,
  recordUsageForNote,
} from '@/lib/billing';
import { getFormattedTodayDate } from '@/lib/date-format';

type AutoExportStatus =
  | 'exported'
  | 'error'
  | 'skipped_no_destination'
  | 'skipped_not_connected'
  | 'not_requested';

type AutoExportOutcome = { status: AutoExportStatus; error?: string };

// If the voice agent told us the user picked Notion AND the user has a default
// Notion destination, push the freshly processed note over without making them
// click Export. Any failure short-circuits to a soft outcome — the note still
// exists and can be exported manually from /app/notes/<id>.
async function tryAutoExportToNotion(opts: {
  noteId: string;
  userId: string;
  destinationProvider: string;
  admin: ReturnType<typeof createSupabaseAdminClient>;
}): Promise<AutoExportOutcome> {
  const { noteId, userId, destinationProvider, admin } = opts;

  if (destinationProvider !== 'notion') {
    return { status: 'not_requested' };
  }

  const { data: destinationData, error: destError } = await admin
    .from('destinations')
    .select('id')
    .eq('user_id', userId)
    .eq('provider', 'notion')
    .eq('is_default', true)
    .maybeSingle();

  const destination = destinationData as { id: string } | null;

  if (destError) {
    return { status: 'error', error: `Failed to load default destination: ${destError.message}` };
  }
  if (!destination) {
    return { status: 'skipped_no_destination' };
  }

  // allowDemoFallback=false: webhook auto-export should never silently write a
  // demo_preview row. If there's no real token we surface skipped_not_connected
  // and let the user reconnect.
  const outcome = await exportNoteToDestination({
    noteId,
    userId,
    destinationId: destination.id,
    supabase: admin,
    allowDemoFallback: false,
  });

  switch (outcome.kind) {
    case 'exported':
      return { status: 'exported' };
    case 'demo':
      // Should not happen with allowDemoFallback=false, but be defensive.
      return { status: 'skipped_not_connected' };
    case 'not_connected':
      return { status: 'skipped_not_connected' };
    case 'not_processed':
      return { status: 'error', error: outcome.message };
    case 'invalid_mode':
      return { status: 'error', error: outcome.message };
    case 'not_found':
    case 'forbidden':
    case 'error':
      return { status: 'error', error: outcome.message };
  }
}

// POST /api/voicebridge/intake
//
// ToughTongueAI scenarios expose a "Custom Function" / "Notify" step that
// can POST a JSON body to an external URL after the conversation
// confirms. This is the receiving side: it authenticates the call by a
// shared secret header, finds the demo Supabase user by email, and writes
// a session + draft note exactly the way /api/sessions/ingest would.
//
// Why a separate route from /api/sessions/ingest:
//   - /api/sessions/ingest expects an authenticated Supabase session
//     (cookie-based) — the TTAI scenario host has no such cookie.
//   - This route is server-to-server, secret-gated, and uses the service
//     role to attribute the note to the configured demo user.
//
// Security:
//   - Requires header `x-voicebridge-secret` matching env TTAI_WEBHOOK_SECRET.
//   - Never invoked from client code. The secret value is never sent in a
//     NEXT_PUBLIC_* env var, never logged, never returned in a response.

const IntakeSchema = z.object({
  note_content: z.string(),
  destination_provider: z.enum(['notion', 'other', 'choose_later', 'unknown']),
  destination_name: z.string().nullable(),
  add_date: z.coerce.boolean(),
  extract_tasks: z.coerce.boolean(),
  confirmed: z.coerce.boolean(),
  summary: z.string().nullable(),
  missing_fields: z.array(z.string()),
  transcript: z.string().nullable(),
  raw: z.record(z.string(), z.unknown()).nullable(),
});

type IntakePayload = z.infer<typeof IntakeSchema>;

// VoiceBridge is voice-only. If a ToughTongue scenario or upstream caller
// ever attaches video-shaped fields (legacy or accidental), strip them
// before we persist `sessions.raw` so the rest of the system never sees
// them. Top-level keys outside IntakeSchema are already silently dropped
// by zod's default strip mode; this covers the permissive `raw` blob.
const VIDEO_FIELD_KEYS = new Set([
  'video',
  'videos',
  'video_url',
  'videoUrl',
  'video_uri',
  'videoUri',
  'video_required',
  'videoRequired',
  'wants_video',
  'wantsVideo',
  'has_video',
  'hasVideo',
  'upload_video',
  'uploadVideo',
  'recording_type',
  'recordingType',
  'media_type',
  'mediaType',
  'media_url',
  'mediaUrl',
  'media',
  'attachment',
  'attachments',
  'camera',
  'webcam',
  'screen_recording',
  'screenRecording',
]);

function stripVideoFields(
  raw: Record<string, unknown> | null | undefined,
): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object') return raw ?? null;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (VIDEO_FIELD_KEYS.has(key)) continue;
    // Drop `{ type: "video" }` or `{ kind: "video_*" }` style discriminators
    // without affecting other strings that may live under those keys.
    if (
      (key === 'type' || key === 'kind') &&
      typeof value === 'string' &&
      /^video\b/i.test(value)
    ) {
      continue;
    }
    out[key] = value;
  }
  return out;
}

function buildTranscriptFromFields(
  p: IntakePayload,
  formattedDate: string,
): string {
  const lines: string[] = [];
  lines.push('VoiceBridge — webhook intake (no transcript provided).');
  lines.push('');
  // Inject the actual date so the downstream model sees a concrete value,
  // never the "yes" preference flag. Date insertion is unconditional — the
  // server is the source of truth for "today" (see lib/date-format.ts and
  // lib/ai-provider.ts's ensureDate guard).
  lines.push(`Date: ${formattedDate}`);
  lines.push(`Note content: ${p.note_content}`);
  lines.push(`Destination provider: ${p.destination_provider}`);
  if (p.destination_name) {
    lines.push(`Destination name: ${p.destination_name}`);
  }
  lines.push(`Extract tasks: ${p.extract_tasks ? 'yes' : 'no'}`);
  if (p.summary) {
    lines.push('');
    lines.push(`Summary: ${p.summary}`);
  }
  if (p.missing_fields.length > 0) {
    lines.push(`Missing fields: ${p.missing_fields.join(', ')}`);
  }
  return lines.join('\n');
}

function inferNoteType(p: IntakePayload): 'meeting' | 'task' | 'idea' | 'other' {
  const text = `${p.note_content} ${p.summary ?? ''}`.toLowerCase();
  if (/\b(meeting|met with|stand[- ]?up|call with|sync with|1:?1|interview)\b/.test(text)) {
    return 'meeting';
  }
  if (
    p.extract_tasks ||
    /\b(todo|to-do|action item|follow[- ]?up|need to|remind me|deadline)\b/.test(text)
  ) {
    return 'task';
  }
  if (/\b(idea|brainstorm|what if|concept|hypothesis)\b/.test(text)) {
    return 'idea';
  }
  return 'other';
}

async function findUserIdByEmail(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  email: string,
): Promise<string | null> {
  // Supabase JS does not expose getUserByEmail; paginate listUsers until we
  // find a match. The demo project is small enough that page 1 will hit.
  const normalized = email.trim().toLowerCase();
  for (let page = 1; page <= 5; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (error) {
      throw new Error(`Auth listUsers failed: ${error.message}`);
    }
    const match = data.users.find(
      (u: { email?: string | null }) => (u.email ?? '').toLowerCase() === normalized,
    );
    if (match) return match.id;
    if (data.users.length < 200) break;
  }
  return null;
}

export async function POST(req: Request) {
  const secret = process.env.TTAI_WEBHOOK_SECRET;
  if (!secret || secret.length === 0) {
    return apiError(
      'not_configured',
      'TTAI_WEBHOOK_SECRET is not set — refusing to accept webhook calls.',
    );
  }

  const headerSecret = req.headers.get('x-voicebridge-secret');
  if (!headerSecret || headerSecret !== secret) {
    return apiError('unauthorized', 'Bad or missing x-voicebridge-secret header.');
  }

  const demoEmail = process.env.TTAI_DEMO_USER_EMAIL;
  if (!demoEmail) {
    return apiError(
      'not_configured',
      'TTAI_DEMO_USER_EMAIL is not set — cannot attribute webhook-created notes.',
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError('bad_request', 'Body must be valid JSON.');
  }

  const parsed = IntakeSchema.safeParse(body);
  if (!parsed.success) {
    return apiError('bad_request', 'Invalid intake payload.', {
      details: parsed.error.flatten(),
    });
  }

  if (parsed.data.confirmed !== true) {
    return apiError(
      'bad_request',
      'Refusing to create a note: confirmed is not true.',
    );
  }

  const admin = createSupabaseAdminClient();

  let userId: string | null;
  try {
    userId = await findUserIdByEmail(admin, demoEmail);
  } catch (err) {
    return apiError('internal', 'Failed to look up demo user.', {
      details: err instanceof Error ? err.message : String(err),
    });
  }
  if (!userId) {
    return apiError(
      'not_found',
      'TTAI_DEMO_USER_EMAIL does not match any Supabase user.',
    );
  }

  const formattedDate = getFormattedTodayDate();
  const transcript =
    parsed.data.transcript && parsed.data.transcript.trim().length > 0
      ? parsed.data.transcript
      : buildTranscriptFromFields(parsed.data, formattedDate);

  // Billing pre-check. Estimate first so the response carries the same
  // numbers as the eventual usage_events row.
  const estimatedSeconds = estimateSecondsUsed({
    source: 'toughtongue',
    transcript,
    raw: parsed.data as unknown as Record<string, unknown>,
  });
  const gate = await canCreateRun(userId, estimatedSeconds);
  if (!gate.allowed && gate.enforcementEnabled) {
    return NextResponse.json(
      {
        error: {
          code: 'billing_required',
          reason: gate.reason,
          message:
            gate.reason === 'card_required'
              ? 'Free trial is exhausted. Add a payment method to continue.'
              : gate.reason === 'paid_usage_cap_reached'
                ? `New accounts are capped at ${gate.paidMinutesThisMonth + gate.estimatedBillableMinutes} paid minutes/month until the first successful invoice.`
                : 'Your subscription is inactive. Update your billing to continue.',
          upgrade_url: '/app/billing',
        },
      },
      { status: 402 },
    );
  }

  // Scrub video-shaped fields from `raw` before persisting. Top-level
  // unknown keys are already dropped by zod; this covers the permissive
  // `raw` blob (and anything we might nest under it later).
  const sanitizedRaw = {
    ...parsed.data,
    raw: stripVideoFields(parsed.data.raw),
  };
  const { data: session, error: sessionError } = await admin
    .from('sessions')
    .insert({
      user_id: userId,
      source: 'toughtongue',
      transcript,
      language: 'en',
      raw: sanitizedRaw,
    })
    .select('id')
    .single();

  if (sessionError || !session) {
    return apiError('internal', 'Failed to create session.', {
      details: sessionError?.message,
    });
  }

  const title =
    parsed.data.summary && parsed.data.summary.trim().length > 0
      ? parsed.data.summary.trim().slice(0, 200)
      : 'VoiceBridge note';

  const { data: note, error: noteError } = await admin
    .from('notes')
    .insert({
      user_id: userId,
      session_id: session.id,
      title,
      content_markdown: parsed.data.note_content,
      note_type: inferNoteType(parsed.data),
      tasks: [],
      action_candidates: [],
      status: 'draft',
    })
    .select('id')
    .single();

  if (noteError || !note) {
    return apiError('internal', 'Failed to create note.', {
      details: noteError?.message,
    });
  }

  // Record usage. A failure here MUST NOT fail the request — the note is on
  // disk and the user is owed a successful response. We log and move on.
  try {
    await recordUsageForNote({
      userId,
      noteId: note.id,
      source: 'toughtongue',
      transcript,
      raw: sanitizedRaw as unknown as Record<string, unknown>,
      supabaseAdmin: admin,
    });
  } catch (err) {
    console.error(
      '[intake] recordUsageForNote failed',
      err instanceof Error ? err.message : 'unknown',
    );
  }

  // Auto-process the note in-band so the demo experience does not require a
  // manual "Process note" click. processNoteById marks status='processing'
  // before calling Claude (or the demo fallback) and writes status='processed'
  // on success, or status='error' + processing_error on failure. We never
  // surface a failed processing as a webhook failure — the note exists and
  // can be re-processed from the note page.
  let processing_status: 'processed' | 'error' = 'processed';
  let processing_error: string | undefined;
  try {
    await processNoteById({ noteId: note.id, supabase: admin });
  } catch (err) {
    processing_status = 'error';
    processing_error = err instanceof Error ? err.message : String(err);
  }

  // Auto-export: only when processing succeeded and the agent recorded
  // destination_provider='notion'. Any export failure is captured into
  // export_status / export_error and never fails the webhook — the note
  // is already on disk and can be manually exported from /app/notes/<id>.
  let auto: AutoExportOutcome;
  if (processing_status !== 'processed') {
    auto = { status: 'not_requested' };
  } else {
    try {
      auto = await tryAutoExportToNotion({
        noteId: note.id,
        userId,
        destinationProvider: parsed.data.destination_provider,
        admin,
      });
    } catch (err) {
      auto = {
        status: 'error',
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  return NextResponse.json({
    ok: true,
    note_id: note.id,
    session_id: session.id,
    processing_status,
    ...(processing_error !== undefined && { processing_error }),
    export_status: auto.status,
    ...(auto.error !== undefined && { export_error: auto.error }),
  });
}
