import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';

// Server-side snapshot of a user's onboarding state. Two reads — one on
// connected_accounts (RLS owner-select) and one on destinations (also RLS
// owner-select) — produce the booleans the UI uses to decide:
//   - whether to surface the setup checklist on /app/onboarding
//   - which banner to render on /app/record
//   - whether the "Connect Notion" card shows as complete
//
// `setupComplete` is the single derived flag the UI gates on:
//   setupComplete = hasNotionConnection && hasDefaultNotionDestination

export type SetupStatus = {
  hasNotionConnection: boolean;
  notionWorkspaceName: string | null;
  hasDefaultNotionDestination: boolean;
  defaultDestinationName: string | null;
  defaultDestinationId: string | null;
  defaultExportMode: 'create_new' | 'append' | null;
  setupComplete: boolean;
};

export const EMPTY_SETUP_STATUS: SetupStatus = {
  hasNotionConnection: false,
  notionWorkspaceName: null,
  hasDefaultNotionDestination: false,
  defaultDestinationName: null,
  defaultDestinationId: null,
  defaultExportMode: null,
  setupComplete: false,
};

/**
 * Resolve the signed-in user's setup state. Pass the cookie-bound server
 * client — every read is owner-scoped through RLS. Returns {@link EMPTY_SETUP_STATUS}
 * if either query fails (we never throw out of a status read; the UI just
 * surfaces "not connected").
 */
export async function getSetupStatus(
  supabase: SupabaseClient,
  userId: string,
): Promise<SetupStatus> {
  const [connectionRes, destinationRes] = await Promise.all([
    supabase
      .from('connected_accounts')
      .select('workspace_name')
      .eq('user_id', userId)
      .eq('provider', 'notion')
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle<{ workspace_name: string | null }>(),
    supabase
      .from('destinations')
      .select('id, name, default_export_mode')
      .eq('user_id', userId)
      .eq('provider', 'notion')
      .eq('is_default', true)
      .maybeSingle<{ id: string; name: string; default_export_mode: 'create_new' | 'append' }>(),
  ]);

  const connection = connectionRes.error ? null : connectionRes.data;
  const destination = destinationRes.error ? null : destinationRes.data;

  const hasNotionConnection = Boolean(connection);
  const hasDefaultNotionDestination = Boolean(destination);

  return {
    hasNotionConnection,
    notionWorkspaceName: connection?.workspace_name ?? null,
    hasDefaultNotionDestination,
    defaultDestinationName: destination?.name ?? null,
    defaultDestinationId: destination?.id ?? null,
    defaultExportMode: destination?.default_export_mode ?? null,
    setupComplete: hasNotionConnection && hasDefaultNotionDestination,
  };
}
