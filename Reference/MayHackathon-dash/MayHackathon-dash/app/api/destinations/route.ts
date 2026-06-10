import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { apiError } from '@/lib/errors';

// GET /api/destinations
// Lists the authenticated user's destinations.
//
// POST /api/destinations
// Creates a destination. When is_default=true, clears prior defaults for
// the same (user, provider) so the partial unique index doesn't trip.
// `default_export_mode='append'` is rejected for database destinations
// (append targets blocks, not database rows).

const CreateSchema = z.object({
  provider: z.literal('notion'),
  name: z.string().trim().min(1, 'name must not be empty.').max(200),
  destination_type: z.enum(['page', 'database']),
  external_id: z.string().trim().min(1, 'external_id must not be empty.'),
  is_default: z.boolean().optional(),
  default_export_mode: z.enum(['create_new', 'append']).optional(),
  connected_account_id: z.string().uuid().optional(),
  settings: z.record(z.string(), z.unknown()).optional(),
});

type DestinationRow = {
  id: string;
  user_id: string;
  provider: 'notion';
  name: string;
  destination_type: 'page' | 'database';
  external_id: string;
  is_default: boolean;
  default_export_mode: 'create_new' | 'append';
  connected_account_id: string | null;
  settings: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

const DEST_COLS =
  'id, user_id, provider, name, destination_type, external_id, is_default, default_export_mode, connected_account_id, settings, created_at, updated_at';

export async function GET() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return apiError('unauthorized', 'Not signed in.');

  const { data, error } = await supabase
    .from('destinations')
    .select(DEST_COLS)
    .order('is_default', { ascending: false })
    .order('name', { ascending: true });

  if (error) {
    return apiError('internal', 'Failed to load destinations.', { details: error.message });
  }
  return NextResponse.json({ destinations: data ?? [] });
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
  const parsed = CreateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError('bad_request', 'Invalid request body.', {
      details: parsed.error.flatten(),
    });
  }
  const input = parsed.data;
  const makeDefault = input.is_default === true;
  const exportMode = input.default_export_mode ?? 'create_new';

  if (input.destination_type === 'database' && exportMode === 'append') {
    return apiError(
      'bad_request',
      'Append mode is not supported for database destinations — each export creates a new row.',
    );
  }

  if (input.connected_account_id) {
    const { data: accountData, error: accountError } = await supabase
      .from('connected_accounts')
      .select('id, user_id, provider')
      .eq('id', input.connected_account_id)
      .maybeSingle();
    const account = accountData as { id: string; user_id: string; provider: 'notion' } | null;
    if (accountError) {
      return apiError('internal', 'Failed to load connected account.', {
        details: accountError.message,
      });
    }
    if (!account) return apiError('not_found', 'Connected account not found.');
    if (account.user_id !== user.id) {
      return apiError('forbidden', 'You do not own this connected account.');
    }
    if (account.provider !== input.provider) {
      return apiError('bad_request', 'Connected account provider does not match destination.');
    }
  }

  if (makeDefault) {
    const { error: clearError } = await supabase
      .from('destinations')
      .update({ is_default: false })
      .eq('user_id', user.id)
      .eq('provider', input.provider)
      .eq('is_default', true);
    if (clearError) {
      return apiError('internal', 'Failed to clear existing default destination.', {
        details: clearError.message,
      });
    }
  }

  const { data: insertData, error: insertError } = await supabase
    .from('destinations')
    .insert({
      user_id: user.id,
      provider: input.provider,
      name: input.name.trim(),
      destination_type: input.destination_type,
      external_id: input.external_id.trim(),
      is_default: makeDefault,
      default_export_mode: exportMode,
      connected_account_id: input.connected_account_id ?? null,
      settings: input.settings ?? {},
    })
    .select(DEST_COLS)
    .single();
  const destination = insertData as DestinationRow | null;

  if (insertError || !destination) {
    return apiError('internal', 'Failed to create destination.', {
      details: insertError?.message,
    });
  }
  return NextResponse.json({ destination });
}
