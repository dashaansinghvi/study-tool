import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { ServiceError } from './errors';
import { processWithProvider } from './ai-provider';

// Shared processing pipeline used by:
//   - POST /api/notes/[id]/process      (user-initiated, server client)
//   - POST /api/voicebridge/intake      (server-to-server, admin client)
//
// Contract:
//   - Loads the linked session's transcript.
//   - Locks the note as `status='processing'`.
//   - Calls processWithProvider() — provider selected by lib/ai-provider.ts
//     (anthropic / gemini / demo). Honors extract_tasks: when false, the
//     processor must return empty tasks/action_candidates AND omit any
//     "Extracted tasks" section from content_markdown.
//   - On success: writes the structured fields back, status='processed', returns the row.
//   - On any failure after the load: marks status='error' with processing_error set, then re-throws.
//
// Callers are responsible for authorisation and state-machine checks
// (conflict on `processing`, short-circuit on `processed` without
// regenerate). The webhook path skips those — the note was just created
// with the correct user_id and is guaranteed to be `draft`.

export type ProcessedNote = {
  id: string;
  user_id: string;
  session_id: string;
  status: 'draft' | 'processing' | 'processed' | 'error';
  title: string;
  summary: string;
  content_markdown: string;
  note_type: string;
  tasks: unknown;
  action_candidates: unknown;
  model: string | null;
  processed_at: string | null;
  processing_error: string | null;
};

export const NOTE_FIELDS =
  'id, user_id, session_id, status, title, summary, content_markdown, note_type, tasks, action_candidates, model, processed_at, processing_error';

export async function processNoteById(opts: {
  noteId: string;
  supabase: SupabaseClient;
  /**
   * When false, the processor must skip task extraction. Defaults to whatever
   * is on the session's raw payload (extract_tasks from the webhook intake);
   * if the session has no preference, defaults to true.
   */
  extractTasks?: boolean;
}): Promise<ProcessedNote> {
  const { noteId, supabase } = opts;

  try {
    const { data: noteRow, error: noteErr } = await supabase
      .from('notes')
      .select('id, session_id')
      .eq('id', noteId)
      .maybeSingle<{ id: string; session_id: string }>();
    if (noteErr || !noteRow) {
      throw new ServiceError(
        'upstream_failed',
        `Failed to load note for processing: ${noteErr?.message ?? 'not found'}`,
      );
    }

    const { data: session, error: sessionError } = await supabase
      .from('sessions')
      .select('id, transcript, raw')
      .eq('id', noteRow.session_id)
      .maybeSingle<{ id: string; transcript: string; raw: unknown }>();
    if (sessionError || !session) {
      throw new ServiceError(
        'upstream_failed',
        `Linked session not found: ${sessionError?.message ?? 'missing'}`,
      );
    }

    const extractTasks = resolveExtractTasks(opts.extractTasks, session.raw);

    const { error: lockError } = await supabase
      .from('notes')
      .update({ status: 'processing', processing_error: null })
      .eq('id', noteId);
    if (lockError) {
      throw new ServiceError(
        'upstream_failed',
        `Failed to mark note as processing: ${lockError.message}`,
      );
    }

    const out = await processWithProvider(session.transcript, { extractTasks });

    const { data: updated, error: writeError } = await supabase
      .from('notes')
      .update({
        title: out.title,
        summary: out.summary,
        content_markdown: out.content_markdown,
        note_type: out.note_type,
        tasks: out.tasks,
        action_candidates: out.action_candidates,
        model: out.model,
        status: 'processed',
        processed_at: new Date().toISOString(),
        processing_error: null,
      })
      .eq('id', noteId)
      .select(NOTE_FIELDS)
      .single();

    if (writeError || !updated) {
      throw new ServiceError(
        'upstream_failed',
        writeError?.message ?? 'Failed to persist processed note.',
        undefined,
        true,
      );
    }

    return updated as ProcessedNote;
  } catch (err) {
    const msg =
      err instanceof ServiceError
        ? err.message
        : err instanceof Error
          ? err.message
          : 'Unknown processing error.';
    await supabase
      .from('notes')
      .update({ status: 'error', processing_error: msg })
      .eq('id', noteId);
    throw err;
  }
}

/** Pull `extract_tasks` from the session.raw blob when the caller doesn't pin it. */
function resolveExtractTasks(explicit: boolean | undefined, raw: unknown): boolean {
  if (typeof explicit === 'boolean') return explicit;
  if (raw && typeof raw === 'object') {
    const v = (raw as Record<string, unknown>).extract_tasks;
    if (typeof v === 'boolean') return v;
    if (typeof v === 'string') {
      const lower = v.trim().toLowerCase();
      if (lower === 'false' || lower === '0' || lower === 'no') return false;
      if (lower === 'true' || lower === '1' || lower === 'yes') return true;
    }
  }
  return true;
}
