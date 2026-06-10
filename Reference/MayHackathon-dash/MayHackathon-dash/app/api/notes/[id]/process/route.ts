import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { apiError, serviceErrorToResponse, ServiceError } from '@/lib/errors';
import { processNoteById, NOTE_FIELDS, type ProcessedNote } from '@/lib/process-note';

// POST /api/notes/[id]/process
//
// State machine:
//   draft       → run AI provider → processed | error
//   processing  → 409 conflict
//   processed   → if regenerate: re-run; else: return existing
//   error       → re-runnable
//
// Actual provider call + status writes live in lib/process-note.ts so the
// webhook intake at /api/voicebridge/intake can reuse them. The active
// provider (Claude / Gemini / demo) is picked by lib/ai-provider.ts based
// on AI_PROVIDER and the matching API key.

const ProcessSchema = z.object({ regenerate: z.boolean().optional() }).optional();

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return apiError('unauthorized', 'Not signed in.');

  let body: unknown = {};
  try {
    const text = await request.text();
    body = text ? JSON.parse(text) : {};
  } catch {
    return apiError('bad_request', 'Body must be valid JSON or empty.');
  }
  const parsed = ProcessSchema.safeParse(body);
  if (!parsed.success) {
    return apiError('bad_request', 'Invalid request body.', {
      details: parsed.error.flatten(),
    });
  }
  const regenerate = parsed.data?.regenerate === true;

  const { data: noteData, error: noteError } = await supabase
    .from('notes')
    .select(NOTE_FIELDS)
    .eq('id', id)
    .maybeSingle();

  const note = noteData as ProcessedNote | null;

  if (noteError) {
    return apiError('internal', 'Failed to load note.', { details: noteError.message });
  }
  if (!note) return apiError('not_found', 'Note not found.');
  if (note.user_id !== user.id) {
    return apiError('forbidden', 'You do not own this note.');
  }

  if (note.status === 'processing') {
    return apiError('conflict', 'Note is already processing.', {
      details: { status: 'processing' },
    });
  }
  if (note.status === 'processed' && !regenerate) {
    return NextResponse.json({ note });
  }

  try {
    const updated = await processNoteById({ noteId: note.id, supabase });
    return NextResponse.json({ note: updated });
  } catch (err) {
    if (err instanceof ServiceError) return serviceErrorToResponse(err);
    const msg = err instanceof Error ? err.message : 'Unknown processing error.';
    return apiError('upstream_failed', 'Note processing failed.', {
      details: msg,
      retryable: true,
    });
  }
}
