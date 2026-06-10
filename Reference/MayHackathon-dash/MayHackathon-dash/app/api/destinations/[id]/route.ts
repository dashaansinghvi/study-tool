import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { apiError } from '@/lib/errors';

// PATCH /api/destinations/[id]
//   Updates name / settings / is_default / default_export_mode / connected_account_id.
//   When is_default=true, clears prior defaults for the same (user, provider)
//   first so the partial unique index doesn't trip.
//
// DELETE /api/destinations/[id]
//   Removes the row. exports.destination_id is ON DELETE SET NULL so prior
//   exports keep their payload but lose their destination pointer.

const PatchSchema = z
  .object({
    name: z.string().trim().min(1, 'name must not be empty.').max(200).optional(),
    settings: z.record(z.string(), z.unknown()).optional(),
    is_default: z.boolean().optional(),
    default_export_mode: z.enum(['create_new', 'append']).optional(),
    connected_account_id: z.union([z.string().uuid(), z.null()]).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message:
      'At least one field (name, settings, is_default, default_export_mode, connected_account_id) is required.',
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

export async function PATCH(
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError('bad_request', 'Body must be valid JSON.');
  }
  const parsed = PatchSchema.safeParse(body);
  if (!parsed.success) {
    return apiError('bad_request', 'Invalid request body.', {
      details: parsed.error.flatten(),
    });
  }

  const { data, error: loadError } = await supabase
    .from('destinations')
    .select('id, user_id, provider, destination_type')
    .eq('id', id)
    .maybeSingle();

  const existing = data as {
    id: string;
    user_id: string;
    provider: 'notion';
    destination_type: 'page' | 'database';
  } | null;

  if (loadError) {
    return apiError('internal', 'Failed to load destination.', { details: loadError.message });
  }
  if (!existing) return apiError('not_found', 'Destination not found.');
  if (existing.user_id !== user.id) {
    return apiError('forbidden', 'You do not own this destination.');
  }

  if (
    parsed.data.default_export_mode === 'append' &&
    existing.destination_type === 'database'
  ) {
    return apiError(
      'bad_request',
      'Append mode is not supported for database destinations — each export creates a new row.',
    );
  }

  if (typeof parsed.data.connected_account_id === 'string') {
    const { data, error: accountError } = await supabase
      .from('connected_accounts')
      .select('id, user_id, provider')
      .eq('id', parsed.data.connected_account_id)
      .maybeSingle();

    const account = data as { id: string; user_id: string; provider: 'notion' } | null;
    if (accountError) {
      return apiError('internal', 'Failed to load connected account.', {
        details: accountError.message,
      });
    }
    if (!account) return apiError('not_found', 'Connected account not found.');
    if (account.user_id !== user.id) {
      return apiError('forbidden', 'You do not own this connected account.');
    }
    if (account.provider !== existing.provider) {
      return apiError('bad_request', 'Connected account provider does not match destination.');
    }
  }

  const patch: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) patch.name = parsed.data.name.trim();
  if (parsed.data.settings !== undefined) patch.settings = parsed.data.settings;
  if (parsed.data.is_default !== undefined) patch.is_default = parsed.data.is_default;
  if (parsed.data.default_export_mode !== undefined)
    patch.default_export_mode = parsed.data.default_export_mode;
  if (parsed.data.connected_account_id !== undefined)
    patch.connected_account_id = parsed.data.connected_account_id;

  if (parsed.data.is_default === true) {
    const { error: clearError } = await supabase
      .from('destinations')
      .update({ is_default: false })
      .eq('user_id', user.id)
      .eq('provider', existing.provider)
      .eq('is_default', true)
      .neq('id', id);
    if (clearError) {
      return apiError('internal', 'Failed to clear existing default destination.', {
        details: clearError.message,
      });
    }
  }

  const { data: updateData, error: updateError } = await supabase
    .from('destinations')
    .update(patch)
    .eq('id', id)
    .select(DEST_COLS)
    .single();

  const destination = updateData as DestinationRow | null;

  if (updateError || !destination) {
    return apiError('internal', 'Failed to update destination.', {
      details: updateError?.message,
    });
  }
  return NextResponse.json({ destination });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return apiError('unauthorized', 'Not signed in.');

  const { data, error: loadError } = await supabase
    .from('destinations')
    .select('id, user_id')
    .eq('id', id)
    .maybeSingle();

  const existing = data as { id: string; user_id: string } | null;

  if (loadError) {
    return apiError('internal', 'Failed to load destination.', { details: loadError.message });
  }
  if (!existing) return apiError('not_found', 'Destination not found.');
  if (existing.user_id !== user.id) {
    return apiError('forbidden', 'You do not own this destination.');
  }

  const { error: deleteError } = await supabase.from('destinations').delete().eq('id', id);
  if (deleteError) {
    return apiError('internal', 'Failed to delete destination.', {
      details: deleteError.message,
    });
  }
  return NextResponse.json({ ok: true });
}
