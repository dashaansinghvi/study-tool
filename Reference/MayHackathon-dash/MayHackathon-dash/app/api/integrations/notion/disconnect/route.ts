import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { apiError } from '@/lib/errors';

// POST /api/integrations/notion/disconnect
//
// Removes the caller's Notion connected_accounts rows. The destination rows
// keep their connected_account_id pointer (it's ON DELETE SET NULL) so the
// destination metadata survives — but the next export will fall through to
// the internal-token / demo paths until the user reconnects.

export async function POST() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return apiError('unauthorized', 'Not signed in.');

  // RLS owner-delete policy means the user-scoped client would work here too,
  // but service role keeps the token writes/reads symmetric.
  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from('connected_accounts')
    .delete()
    .eq('user_id', user.id)
    .eq('provider', 'notion');

  if (error) {
    return apiError('internal', 'Failed to disconnect Notion.', { details: error.message });
  }
  return NextResponse.json({ ok: true });
}
