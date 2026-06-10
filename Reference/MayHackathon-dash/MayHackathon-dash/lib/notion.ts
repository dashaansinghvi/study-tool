import 'server-only';
import { Client, APIResponseError } from '@notionhq/client';
import { markdownToBlocks, type NotionBlock } from './markdown-to-notion';
import { ServiceError } from './errors';
import { createSupabaseAdminClient } from './supabase/admin';
import { decryptSecret } from './integration-crypto';

// Notion client.
//
// Token-picker policy (per request):
//   1. The signed-in user's OAuth access token (connected_accounts.notion)
//      — decrypted server-side, never exposed to client code.
//   2. NOTION_INTERNAL_TOKEN_OPTIONAL — fallback for users who haven't
//      completed OAuth, and for demo / scripted flows.
//   3. Otherwise throw ServiceError('not_configured', 'Notion is not connected.').
//
// Demo-mode honesty: this module never lies about success. If no token is
// available, callers throw. The route handler decides whether to render a
// demo_preview row instead of a real export.

export const NOTION_API_VERSION = process.env.NOTION_API_VERSION ?? '2022-06-28';

export type TokenSource = 'oauth' | 'internal_fallback';

export function isInternalTokenConfigured(): boolean {
  return Boolean(process.env.NOTION_INTERNAL_TOKEN_OPTIONAL);
}

type ConnectedAccountTokenRow = {
  access_token_encrypted: string;
  workspace_name: string | null;
  workspace_id: string | null;
};

async function loadOAuthToken(
  userId: string,
): Promise<{ token: string; workspaceName: string | null; workspaceId: string | null } | null> {
  // Service-role read — RLS would also allow it (owner select), but the admin
  // client matches the side that wrote the row and avoids requiring the user
  // session cookie for callers that don't have it (e.g. background jobs).
  const admin = createSupabaseAdminClient();
  const { data: dataRaw, error } = await admin
    .from('connected_accounts')
    .select('access_token_encrypted, workspace_name, workspace_id')
    .eq('user_id', userId)
    .eq('provider', 'notion')
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  const data = dataRaw as ConnectedAccountTokenRow | null;

  if (error || !data) return null;

  // decryptSecret throws a ServiceError when the key is missing or the
  // ciphertext is tampered. Let it propagate — the caller's catch path treats
  // it as a connection problem, not a silent fallback to the demo route.
  const token = decryptSecret(data.access_token_encrypted);
  return {
    token,
    workspaceName: data.workspace_name,
    workspaceId: data.workspace_id,
  };
}

export async function getNotionClientForUser(userId: string): Promise<{
  client: Client;
  source: TokenSource;
  workspaceName: string | null;
  workspaceId: string | null;
}> {
  const oauth = await loadOAuthToken(userId);
  if (oauth) {
    return {
      client: new Client({ auth: oauth.token, notionVersion: NOTION_API_VERSION }),
      source: 'oauth',
      workspaceName: oauth.workspaceName,
      workspaceId: oauth.workspaceId,
    };
  }
  const fallback = process.env.NOTION_INTERNAL_TOKEN_OPTIONAL;
  if (fallback) {
    return {
      client: new Client({ auth: fallback, notionVersion: NOTION_API_VERSION }),
      source: 'internal_fallback',
      workspaceName: null,
      workspaceId: null,
    };
  }
  throw new ServiceError(
    'not_configured',
    'Notion is not connected. Connect your workspace from /app/extensions.',
  );
}

/**
 * True if at least one path is available for `userId` (their OAuth token or
 * the internal fallback). Cheap pre-check for routes that want to choose
 * between the real path and the demo path without throwing.
 */
export async function hasAnyTokenForUser(userId: string): Promise<boolean> {
  const oauth = await loadOAuthToken(userId);
  if (oauth) return true;
  return isInternalTokenConfigured();
}

export type DestinationRef = {
  destination_type: 'page' | 'database';
  external_id: string;
};

export type NoteTask = {
  id?: string;
  text?: string;
  done?: boolean;
};

export type NoteForExport = {
  title: string;
  summary: string;
  content_markdown: string;
  tasks?: NoteTask[];
};

// True if the user-visible clean-note markdown already includes a Tasks
// section (heading or to-do items). When it does, skip appending our own
// tasks block to avoid duplicating the task list in Notion.
function contentAlreadyHasTasks(content: string): boolean {
  if (/^\s*#{1,3}\s+tasks\b/im.test(content)) return true;
  if (/^\s*[-*]\s+\[[ xX]\]\s+/m.test(content)) return true;
  return false;
}

function buildTaskBlocks(tasks: NoteTask[] | undefined, content: string): NotionBlock[] {
  if (!tasks || tasks.length === 0) return [];
  const cleaned = tasks
    .map((t) => ({
      text: (t.text ?? '').trim(),
      done: Boolean(t.done),
    }))
    .filter((t) => t.text.length > 0);
  if (cleaned.length === 0) return [];
  if (contentAlreadyHasTasks(content)) return [];

  const blocks: NotionBlock[] = [
    {
      object: 'block',
      type: 'heading_2',
      heading_2: { rich_text: [{ type: 'text', text: { content: 'Tasks' } }] },
    },
  ];
  for (const t of cleaned) {
    blocks.push({
      object: 'block',
      type: 'to_do',
      to_do: {
        rich_text: [{ type: 'text', text: { content: t.text } }],
        checked: t.done,
      },
    });
  }
  return blocks;
}

export type ExportPayload = {
  parent: { page_id: string } | { database_id: string };
  properties: Record<string, unknown>;
  children: NotionBlock[];
};

export function buildExportChildren(note: NoteForExport): NotionBlock[] {
  const children: NotionBlock[] = [];
  if (note.summary.trim()) {
    children.push({
      object: 'block',
      type: 'callout',
      callout: {
        rich_text: [{ type: 'text', text: { content: note.summary } }],
        icon: { type: 'emoji', emoji: '📝' },
      },
    });
  }
  for (const block of markdownToBlocks(note.content_markdown)) {
    children.push(block);
  }
  for (const block of buildTaskBlocks(note.tasks, note.content_markdown)) {
    children.push(block);
  }
  return children;
}

export function buildExportPayload({
  destination,
  note,
}: {
  destination: DestinationRef;
  note: NoteForExport;
}): ExportPayload {
  const title = note.title.trim() || 'Untitled note';
  const children = buildExportChildren(note);

  if (destination.destination_type === 'database') {
    return {
      parent: { database_id: destination.external_id },
      // Best-effort: most Notion databases use a "Name" title property.
      // If yours doesn't, set it via the destination's settings post-hackathon.
      properties: {
        Name: { title: [{ type: 'text', text: { content: title } }] },
      },
      children,
    };
  }

  return {
    parent: { page_id: destination.external_id },
    properties: {
      title: [{ type: 'text', text: { content: title } }],
    },
    children,
  };
}

function wrapNotionError(err: unknown, fallbackMessage: string): never {
  if (err instanceof ServiceError) throw err;
  if (err instanceof APIResponseError) {
    throw new ServiceError(
      'upstream_failed',
      `Notion API error: ${err.message}`,
      { code: err.code },
      true,
    );
  }
  const msg = err instanceof Error ? err.message : 'Unknown Notion error';
  throw new ServiceError('upstream_failed', `${fallbackMessage}: ${msg}`, undefined, true);
}

export async function createNotePageForUser({
  userId,
  destination,
  note,
}: {
  userId: string;
  destination: DestinationRef;
  note: NoteForExport;
}): Promise<{ external_id: string; external_url: string; source: TokenSource }> {
  const { client, source } = await getNotionClientForUser(userId);
  const payload = buildExportPayload({ destination, note });

  try {
    const res = await client.pages.create(
      payload as Parameters<typeof client.pages.create>[0],
    );
    const id = (res as { id?: string }).id ?? '';
    const url = (res as { url?: string }).url ?? '';
    if (!id) {
      throw new ServiceError('upstream_failed', 'Notion returned no page id.', undefined, true);
    }
    return { external_id: id, external_url: url, source };
  } catch (err) {
    wrapNotionError(err, 'Notion call failed');
  }
}

export async function appendBlocksForUser({
  userId,
  pageId,
  note,
}: {
  userId: string;
  pageId: string;
  note: NoteForExport;
}): Promise<{ external_id: string; source: TokenSource }> {
  const { client, source } = await getNotionClientForUser(userId);
  const children = buildExportChildren(note);

  try {
    await client.blocks.children.append({
      block_id: pageId,
      children: children as Parameters<typeof client.blocks.children.append>[0]['children'],
    });
    return { external_id: pageId, source };
  } catch (err) {
    wrapNotionError(err, 'Notion append failed');
  }
}

// Create a fresh VoiceBridge-shaped database under a Notion page the user
// has already shared with the VoiceBridge integration. The schema is
// intentionally small — Name (title) + the few properties the exporter
// will actually populate. Notion will reject the request with a 403/404
// if the parent page is not shared with the bot; we wrap that into a
// ServiceError so the caller can surface a clear "add VoiceBridge to
// this page" message instead of leaking raw Notion error text.
export async function createVoiceBridgeDatabaseForUser({
  userId,
  parentPageId,
  databaseName,
}: {
  userId: string;
  parentPageId: string;
  databaseName: string;
}): Promise<{ external_id: string; external_url: string | null; title: string }> {
  const { client } = await getNotionClientForUser(userId);
  const title = databaseName.trim() || 'VoiceBridge notes';

  try {
    const res = await client.databases.create({
      parent: { type: 'page_id', page_id: parentPageId },
      title: [{ type: 'text', text: { content: title } }],
      properties: {
        Name: { title: {} },
        Summary: { rich_text: {} },
        Source: {
          select: {
            options: [
              { name: 'Voice', color: 'blue' },
              { name: 'Manual paste', color: 'gray' },
              { name: 'ToughTongue', color: 'purple' },
            ],
          },
        },
        'Created by VoiceBridge': { checkbox: {} },
        'Captured at': { date: {} },
        Tasks: { rich_text: {} },
        'Export status': {
          select: {
            options: [
              { name: 'exported', color: 'green' },
              { name: 'demo_preview', color: 'yellow' },
              { name: 'error', color: 'red' },
            ],
          },
        },
      },
    } as Parameters<typeof client.databases.create>[0]);

    const id = (res as { id?: string }).id ?? '';
    const url = (res as { url?: string }).url ?? null;
    if (!id) {
      throw new ServiceError(
        'upstream_failed',
        'Notion returned no database id.',
        undefined,
        true,
      );
    }
    return { external_id: id, external_url: url, title };
  } catch (err) {
    // Notion permission failures show up as `object_not_found` /
    // `restricted_resource` from the SDK. Re-shape so the API layer can
    // tell the user what to do instead of dumping Notion's wording.
    if (err instanceof APIResponseError) {
      if (
        err.code === 'object_not_found' ||
        err.code === 'restricted_resource' ||
        err.code === 'unauthorized'
      ) {
        throw new ServiceError(
          'bad_request',
          'VoiceBridge does not have access to that parent page. Open the page in Notion → ⋯ → Add connections → VoiceBridge, then try again.',
          { code: err.code, notion_permission: true },
          false,
        );
      }
    }
    wrapNotionError(err, 'Notion database create failed');
  }
}

// Notion v5 search filters by 'page' or 'data_source' (databases are queried
// via their data sources in v5). We accept the legacy 'database' alias and
// translate so callers don't have to track the rename.
export async function searchForUser(
  userId: string,
  query: string,
  type?: 'page' | 'database' | 'data_source',
) {
  const { client } = await getNotionClientForUser(userId);
  const value: 'page' | 'data_source' | undefined =
    type === 'database' ? 'data_source' : type;
  return client.search({
    query,
    filter: value ? { value, property: 'object' } : undefined,
  });
}
