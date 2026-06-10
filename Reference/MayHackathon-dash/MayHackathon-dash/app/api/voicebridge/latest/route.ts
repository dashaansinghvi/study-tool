import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { apiError } from '@/lib/errors';

// GET /api/voicebridge/latest
//
// Returns the most recent note for the signed-in user whose underlying
// session was created via the ToughTongue webhook path
// (sessions.source = 'toughtongue'). Used by the /app/record page so the
// user can jump to whatever the webhook just dropped in.
//
// Returns { note: null } when none exist — the page surfaces that as a
// friendly "no voice note received yet" state rather than an error.

type LatestRow = {
  id: string;
  title: string;
  status: string;
  created_at: string;
};

export async function GET() {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return apiError('unauthorized', 'Not signed in.');
  }

  // !inner forces an inner join so we only get notes whose linked session
  // matches source='toughtongue'. RLS still scopes to the caller's rows.
  const { data: dataRaw, error } = await supabase
    .from('notes')
    .select('id, title, status, created_at, sessions!inner(source)')
    .eq('user_id', user.id)
    .eq('sessions.source', 'toughtongue')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  const data = dataRaw as LatestRow | null;

  if (error) {
    return apiError('internal', 'Failed to load latest voice note.', {
      details: error.message,
    });
  }

  if (!data) {
    return NextResponse.json({ note: null });
  }

  return NextResponse.json({
    note: {
      id: data.id,
      title: data.title,
      status: data.status,
      created_at: data.created_at,
    },
  });
}
