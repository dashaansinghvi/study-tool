import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { ServiceError } from './errors';
import {
  appendBlocksForUser,
  buildExportPayload,
  createNotePageForUser,
  hasAnyTokenForUser,
} from './notion';

// Shared export pipeline used by:
//   - POST /api/notes/[id]/export       (user-initiated, server client)
//   - POST /api/voicebridge/intake      (server-to-server auto-export, admin client)
//
// Contract:
//   - Caller MUST have already authenticated the user and verified that
//     `userId` owns both `noteId` and `destinationId`. This helper re-verifies
//     by re-selecting both rows with the supplied client and rejecting on
//     ownership mismatch — RLS + service-role-bypass means we cannot rely on
//     the client identity alone.
//   - Note must be `status='processed'`. Other statuses → `not_processed`
//     (a state-machine outcome, not a thrown error — callers decide how to
//     surface it).
//   - When no token is available AND `allowDemoFallback=true` AND
//     ENABLE_DEMO_FALLBACK=true: writes a demo_preview row, returns 'demo'.
//   - When no token is available AND demo not allowed: returns 'not_connected'.
//   - On real Notion success: writes `status='exported'`, returns 'exported'.
//   - On real Notion failure: writes `status='error'` + error message,
//     returns 'error'.
//
// Demo-mode honesty: `exports.status='exported'` is set only after a
// successful Notion API call. Everything else is a labelled non-success.

export type ExportMode = 'create_new' | 'append';

export type ExportRow = {
  id: string;
  status: 'pending' | 'exporting' | 'exported' | 'demo_preview' | 'error';
  demo_mode: boolean;
  external_url: string | null;
  external_id: string | null;
  payload: unknown;
  provider: 'notion';
  destination_id: string | null;
  error: string | null;
  export_mode: ExportMode;
  updated_at: string;
};

export type ExportOutcome =
  | { kind: 'exported'; row: ExportRow }
  | { kind: 'demo'; row: ExportRow }
  | { kind: 'not_connected'; message: string }
  | { kind: 'not_found'; message: string }
  | { kind: 'forbidden'; message: string }
  | { kind: 'invalid_mode'; message: string }
  | { kind: 'not_processed'; status: 'draft' | 'processing' | 'error'; message: string }
  | { kind: 'error'; message: string; retryable?: boolean; row?: ExportRow };

const EXPORT_FIELDS =
  'id, status, demo_mode, external_url, external_id, payload, provider, destination_id, error, export_mode, updated_at';

type NoteRow = {
  id: string;
  user_id: string;
  title: string;
  summary: string;
  content_markdown: string;
  status: 'draft' | 'processing' | 'processed' | 'error';
};

type DestinationRow = {
  id: string;
  user_id: string;
  provider: 'notion';
  destination_type: 'page' | 'database';
  external_id: string;
  default_export_mode: ExportMode;
};

export async function exportNoteToDestination(opts: {
  noteId: string;
  userId: string;
  destinationId: string;
  mode?: ExportMode;
  supabase: SupabaseClient;
  // When true (default), allow writing a demo_preview row if no token exists
  // and ENABLE_DEMO_FALLBACK=true. Set false in auto-export paths that should
  // never claim a demo as a real export.
  allowDemoFallback?: boolean;
}): Promise<ExportOutcome> {
  const { noteId, userId, destinationId, supabase } = opts;
  const allowDemoFallback = opts.allowDemoFallback ?? true;

  const { data: note, error: noteError } = await supabase
    .from('notes')
    .select('id, user_id, title, summary, content_markdown, status')
    .eq('id', noteId)
    .maybeSingle<NoteRow>();
  if (noteError) {
    return { kind: 'error', message: `Failed to load note: ${noteError.message}` };
  }
  if (!note) return { kind: 'not_found', message: 'Note not found.' };
  if (note.user_id !== userId) {
    return { kind: 'forbidden', message: 'You do not own this note.' };
  }
  if (note.status !== 'processed') {
    return {
      kind: 'not_processed',
      status: note.status,
      message: `Note must be processed before exporting (current status: ${note.status}).`,
    };
  }

  const { data: destination, error: destError } = await supabase
    .from('destinations')
    .select('id, user_id, provider, destination_type, external_id, default_export_mode')
    .eq('id', destinationId)
    .maybeSingle<DestinationRow>();
  if (destError) {
    return { kind: 'error', message: `Failed to load destination: ${destError.message}` };
  }
  if (!destination) return { kind: 'not_found', message: 'Destination not found.' };
  if (destination.user_id !== userId) {
    return { kind: 'forbidden', message: 'You do not own this destination.' };
  }

  const exportMode: ExportMode =
    opts.mode ?? destination.default_export_mode ?? 'create_new';

  if (exportMode === 'append' && destination.destination_type === 'database') {
    return {
      kind: 'invalid_mode',
      message:
        'Append mode is not supported for database destinations — each export creates a new row.',
    };
  }

  const tokenAvailable = await hasAnyTokenForUser(userId);
  const demoOn = process.env.ENABLE_DEMO_FALLBACK === 'true';

  if (!tokenAvailable && !(demoOn && allowDemoFallback)) {
    return {
      kind: 'not_connected',
      message: 'Notion is not connected. Connect your workspace from /app/extensions.',
    };
  }

  const destinationRef = {
    destination_type: destination.destination_type,
    external_id: destination.external_id,
  };
  const noteForExport = {
    title: note.title,
    summary: note.summary,
    content_markdown: note.content_markdown,
  };

  const builtPayload = buildExportPayload({ destination: destinationRef, note: noteForExport });

  const initialRow = {
    user_id: userId,
    note_id: noteId,
    destination_id: destinationId,
    provider: 'notion' as const,
    payload: builtPayload as unknown,
    external_url: null as string | null,
    external_id: null as string | null,
    error: null as string | null,
    status: (tokenAvailable ? 'exporting' : 'demo_preview') as 'exporting' | 'demo_preview',
    demo_mode: !tokenAvailable,
    export_mode: exportMode,
  };

  const { data: upserted, error: upsertError } = await supabase
    .from('exports')
    .upsert(initialRow, { onConflict: 'note_id,provider' })
    .select(EXPORT_FIELDS)
    .single<ExportRow>();

  if (upsertError || !upserted) {
    return {
      kind: 'error',
      message: `Failed to upsert export row: ${upsertError?.message ?? 'unknown'}`,
    };
  }

  if (!tokenAvailable) {
    return { kind: 'demo', row: upserted };
  }

  try {
    let external_id: string;
    let external_url: string | null;

    if (exportMode === 'append') {
      const r = await appendBlocksForUser({
        userId,
        pageId: destination.external_id,
        note: noteForExport,
      });
      external_id = r.external_id;
      external_url = null;
    } else {
      const r = await createNotePageForUser({
        userId,
        destination: destinationRef,
        note: noteForExport,
      });
      external_id = r.external_id;
      external_url = r.external_url;
    }

    const { data: finalized, error: finalError } = await supabase
      .from('exports')
      .update({
        status: 'exported',
        external_id,
        external_url,
        error: null,
      })
      .eq('id', upserted.id)
      .select(EXPORT_FIELDS)
      .single<ExportRow>();

    if (finalError || !finalized) {
      return {
        kind: 'error',
        message: `Failed to finalize export row: ${finalError?.message ?? 'unknown'}`,
        row: upserted,
      };
    }
    return { kind: 'exported', row: finalized };
  } catch (err) {
    const message =
      err instanceof ServiceError
        ? err.message
        : err instanceof Error
          ? err.message
          : 'Unknown export error.';
    const retryable = err instanceof ServiceError ? err.retryable : true;
    await supabase
      .from('exports')
      .update({ status: 'error', error: message })
      .eq('id', upserted.id);
    return { kind: 'error', message, retryable, row: upserted };
  }
}
