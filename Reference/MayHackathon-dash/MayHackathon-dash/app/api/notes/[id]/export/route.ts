import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { apiError } from '@/lib/errors';
import { exportNoteToDestination } from '@/lib/export-note';

// POST /api/notes/[id]/export
//
// Body: { destinationId: string, mode?: 'create_new' | 'append' }.
// When mode is omitted, the destination's default_export_mode is used.
// Append + database is rejected with bad_request.
//
// The token-picking, ownership re-verification, ordered exports row writes,
// and demo-fallback rules all live in lib/export-note.ts so the same logic
// runs for webhook-triggered auto-export (/api/voicebridge/intake).
//
// Demo-mode honesty: status='exported' is ONLY ever set on real Notion success.

const ExportSchema = z.object({
  destinationId: z.string().uuid('destinationId must be a UUID.'),
  mode: z.enum(['create_new', 'append']).optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: noteId } = await params;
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
  const parsed = ExportSchema.safeParse(body);
  if (!parsed.success) {
    return apiError('bad_request', 'Invalid request body.', {
      details: parsed.error.flatten(),
    });
  }

  const outcome = await exportNoteToDestination({
    noteId,
    userId: user.id,
    destinationId: parsed.data.destinationId,
    mode: parsed.data.mode,
    supabase,
  });

  switch (outcome.kind) {
    case 'exported':
    case 'demo':
      return NextResponse.json({ export: outcome.row });
    case 'not_found':
      return apiError('not_found', outcome.message);
    case 'forbidden':
      return apiError('forbidden', outcome.message);
    case 'invalid_mode':
      return apiError('bad_request', outcome.message);
    case 'not_processed':
      return apiError('conflict', outcome.message, {
        details: { status: outcome.status },
      });
    case 'not_connected':
      return apiError('not_configured', outcome.message);
    case 'error':
      return apiError('upstream_failed', outcome.message, {
        retryable: outcome.retryable ?? true,
      });
  }
}
