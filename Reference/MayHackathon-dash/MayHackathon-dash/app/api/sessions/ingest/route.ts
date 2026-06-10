import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { apiError } from '@/lib/errors';
import {
  canCreateRun,
  estimateSecondsUsed,
  recordUsageForNote,
} from '@/lib/billing';

// POST /api/sessions/ingest
//
// Two sources:
//   - 'manual_paste'  — disaster fallback, always works
//   - 'toughtongue'   — voice-first: a conversational TTAI scenario
//                       (docs/toughtongue-scenario.md) interviews the user.
//                       When session.complete fires, the client forwards
//                       sessionId + (whatever it has of) transcript /
//                       structuredFields / raw.
//
// TODO(verify): real TTAI session fetch lives in lib/ttai.fetchSession()
// and is gated by TTAI_API_KEY. The exact endpoint isn't confirmed yet, so
// this route currently uses the client-forwarded transcript when the key
// is set, and a canned conversational demo when ENABLE_DEMO_FALLBACK=true
// and the key is missing.

const StructuredFieldsSchema = z
  .object({
    note_content: z.string().optional(),
    destination_provider: z.enum(['notion', 'other']).optional(),
    destination_name: z.string().nullable().optional(),
    add_date: z.boolean().optional(),
    extract_tasks: z.boolean().optional(),
    confirmed: z.boolean().optional(),
  })
  .strict();

const IngestSchema = z.discriminatedUnion('source', [
  z.object({
    source: z.literal('manual_paste'),
    transcript: z.string().min(1, 'Transcript is required.'),
  }),
  z.object({
    source: z.literal('toughtongue'),
    sessionId: z.string().min(1, 'sessionId is required.'),
    transcript: z.string().optional(),
    structuredFields: StructuredFieldsSchema.optional(),
    raw: z.record(z.string(), z.unknown()).optional(),
  }),
]);

function demoConversationalTranscript(sessionId: string): string {
  return [
    `[demo fallback] Simulated VoiceBridge scenario session ${sessionId}.`,
    '',
    'AI: Hi, I\'m VoiceBridge. What would you like to capture today?',
    'User: I had a meeting with Hillary about the VoiceBridge pitch. We agreed to lead with the voice-first angle, and I need to send the deck draft by Friday and book a follow-up next Tuesday.',
    'AI: Where should I send it — Notion, or something else?',
    'User: Notion.',
    'AI: Which destination should I use?',
    'User: Demo notes.',
    'AI: Should I add today\'s date to it?',
    'User: Yes.',
    'AI: Should I pull out any tasks from what you said?',
    'User: Yes.',
    'AI: Got it — I\'ll send the Hillary VoiceBridge pitch meeting to Demo notes, with today\'s date, with task extraction. Should I confirm?',
    'User: Confirm.',
    'AI: Confirmed. Closing the session now — the VoiceBridge app will save your note in a moment.',
  ].join('\n');
}

function demoStructuredFields(): z.infer<typeof StructuredFieldsSchema> {
  return {
    note_content:
      'Meeting with Hillary about the VoiceBridge pitch. Agreed to lead with the voice-first angle. Send the deck draft by Friday. Book a follow-up next Tuesday.',
    destination_provider: 'notion',
    destination_name: 'Demo notes',
    add_date: true,
    extract_tasks: true,
    confirmed: true,
  };
}

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return apiError('unauthorized', 'Not signed in.');

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError('bad_request', 'Body must be valid JSON.');
  }

  const parsed = IngestSchema.safeParse(body);
  if (!parsed.success) {
    return apiError('bad_request', 'Invalid request body.', {
      details: parsed.error.flatten(),
    });
  }

  let transcript: string;
  let raw: Record<string, unknown> | null = null;
  let externalSessionId: string | null = null;

  if (parsed.data.source === 'manual_paste') {
    transcript = parsed.data.transcript;
  } else {
    externalSessionId = parsed.data.sessionId;

    if (process.env.TTAI_API_KEY) {
      // Real TTAI fetch is not wired yet (lib/ttai.fetchSession TODO(verify)).
      // For now, trust the client-forwarded transcript if present, otherwise
      // refuse rather than fabricate success.
      if (!parsed.data.transcript || !parsed.data.transcript.trim()) {
        return apiError(
          'not_configured',
          'Server-side TTAI session fetch is not wired yet (TODO(verify) in lib/ttai.ts). ' +
            'The client must forward transcript at session.complete until then.',
        );
      }
      transcript = parsed.data.transcript;
      raw = {
        forwardedByClient: true,
        sessionId: parsed.data.sessionId,
        structuredFields: parsed.data.structuredFields ?? null,
        ...(parsed.data.raw ?? {}),
      };
    } else if (process.env.ENABLE_DEMO_FALLBACK === 'true') {
      transcript =
        parsed.data.transcript?.trim() ||
        demoConversationalTranscript(parsed.data.sessionId);
      raw = {
        demo: true,
        sessionId: parsed.data.sessionId,
        structuredFields:
          parsed.data.structuredFields ?? demoStructuredFields(),
        ...(parsed.data.raw ?? {}),
      };
    } else {
      return apiError(
        'not_configured',
        'TTAI_API_KEY missing and ENABLE_DEMO_FALLBACK is not true.',
      );
    }
  }

  // Billing pre-check.
  const billingSource =
    parsed.data.source === 'toughtongue' ? 'toughtongue' : 'manual_paste';
  const estimatedSeconds = estimateSecondsUsed({
    source: billingSource,
    transcript,
    raw,
  });
  const gate = await canCreateRun(user.id, estimatedSeconds);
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

  // RLS allows owner-insert because user_id = auth.uid().
  const { data: session, error: sessionError } = await supabase
    .from('sessions')
    .insert({
      user_id: user.id,
      source: parsed.data.source,
      transcript,
      external_session_id: externalSessionId,
      raw,
    })
    .select('id, transcript, source')
    .single();

  if (sessionError || !session) {
    return apiError('internal', 'Failed to create session.', {
      details: sessionError?.message,
    });
  }

  const { data: note, error: noteError } = await supabase
    .from('notes')
    .insert({
      user_id: user.id,
      session_id: session.id,
      status: 'draft',
      title: 'Untitled note',
    })
    .select('id, status')
    .single();

  if (noteError || !note) {
    return apiError('internal', 'Failed to create note.', {
      details: noteError?.message,
    });
  }

  try {
    await recordUsageForNote({
      userId: user.id,
      noteId: note.id,
      source: billingSource,
      transcript,
      raw,
      supabaseAdmin: createSupabaseAdminClient(),
    });
  } catch (err) {
    console.error(
      '[ingest] recordUsageForNote failed',
      err instanceof Error ? err.message : 'unknown',
    );
  }

  return NextResponse.json({ session, note });
}
