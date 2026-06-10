import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { apiError, serviceErrorToResponse } from '@/lib/errors';
import { createVoiceBridgeDatabaseForUser } from '@/lib/notion';

// POST /api/notion/create-database
//
// Body:
//   { parent_page_id: string, database_name: string, set_as_default?: boolean }
//
// Creates a new Notion database under `parent_page_id` (which must be a
// page the user has already shared with the VoiceBridge connection),
// then inserts it as a `destination` row scoped to the authenticated
// user. The Notion call goes through `lib/notion.ts → getNotionClientForUser`,
// so all token-picking + decryption rules stay in one place.
//
// Mirrors the unique-default invariant from `POST /api/destinations`: if
// `set_as_default=true`, any prior default destination for the same
// (user, provider='notion') is cleared first so the partial unique index
// doesn't trip. Database destinations always use `default_export_mode='create_new'`
// because append mode is not meaningful against a database row.

const CreateDatabaseSchema = z.object({
  parent_page_id: z.string().trim().min(1, 'parent_page_id must not be empty.'),
  database_name: z
    .string()
    .trim()
    .min(1, 'database_name must not be empty.')
    .max(200, 'database_name is too long.'),
  set_as_default: z.boolean().optional(),
});

const DEST_COLS =
  'id, user_id, provider, name, destination_type, external_id, is_default, default_export_mode, connected_account_id, settings, created_at, updated_at';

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
  const parsed = CreateDatabaseSchema.safeParse(body);
  if (!parsed.success) {
    return apiError('bad_request', 'Invalid request body.', {
      details: parsed.error.flatten(),
    });
  }
  const { parent_page_id, database_name } = parsed.data;
  const makeDefault = parsed.data.set_as_default === true;

  let created: { external_id: string; external_url: string | null; title: string };
  try {
    created = await createVoiceBridgeDatabaseForUser({
      userId: user.id,
      parentPageId: parent_page_id,
      databaseName: database_name,
    });
  } catch (err) {
    return serviceErrorToResponse(err);
  }

  if (makeDefault) {
    const { error: clearError } = await supabase
      .from('destinations')
      .update({ is_default: false })
      .eq('user_id', user.id)
      .eq('provider', 'notion')
      .eq('is_default', true);
    if (clearError) {
      return apiError('internal', 'Failed to clear existing default destination.', {
        details: clearError.message,
      });
    }
  }

  const { data: destinationData, error: insertError } = await supabase
    .from('destinations')
    .insert({
      user_id: user.id,
      provider: 'notion',
      name: created.title,
      destination_type: 'database',
      external_id: created.external_id,
      is_default: makeDefault,
      default_export_mode: 'create_new',
      connected_account_id: null,
      settings: created.external_url
        ? { notion_url: created.external_url, created_by_voicebridge: true }
        : { created_by_voicebridge: true },
    })
    .select(DEST_COLS)
    .single();

  const destination = destinationData as DestinationRow | null;

  if (insertError || !destination) {
    return apiError('internal', 'Failed to save destination after database create.', {
      details: insertError?.message,
    });
  }

  return NextResponse.json({ destination });
}
