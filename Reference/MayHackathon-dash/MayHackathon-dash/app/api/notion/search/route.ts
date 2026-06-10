import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { apiError, ServiceError } from '@/lib/errors';
import { searchForUser } from '@/lib/notion';

// GET /api/notion/search?q=&type=page|database
//
// Token priority:
//   1. The signed-in user's Notion OAuth token (connected_accounts).
//   2. NOTION_INTERNAL_TOKEN_OPTIONAL fallback (only sees pages shared with
//      that one integration).
//   3. Neither → either canned demo results (when ENABLE_DEMO_FALLBACK=true)
//      or 503 not_configured with a clear "Notion is not connected." message.

type SearchResult = {
  id: string;
  type: 'page' | 'database';
  title: string;
  url: string;
  icon: string | null;
  demo?: boolean;
};

const DEMO_RESULTS: SearchResult[] = [
  {
    id: 'demo-page-inbox',
    type: 'page',
    title: '📥 Demo Inbox (page)',
    url: 'https://www.notion.so/demo-inbox',
    icon: '📥',
    demo: true,
  },
  {
    id: 'demo-database-tasks',
    type: 'database',
    title: '✅ Demo Tasks (database)',
    url: 'https://www.notion.so/demo-tasks',
    icon: '✅',
    demo: true,
  },
  {
    id: 'demo-page-journal',
    type: 'page',
    title: '📓 Demo Journal (page)',
    url: 'https://www.notion.so/demo-journal',
    icon: '📓',
    demo: true,
  },
];

type NotionAny = Record<string, unknown>;

function readObjectType(item: NotionAny): 'page' | 'database' | null {
  const obj = item.object;
  if (obj === 'page') return 'page';
  if (obj === 'database' || obj === 'data_source') return 'database';
  return null;
}

function readId(item: NotionAny): string {
  return typeof item.id === 'string' ? item.id : '';
}

function readUrl(item: NotionAny): string {
  return typeof item.url === 'string' ? item.url : '';
}

function readIcon(item: NotionAny): string | null {
  const icon = item.icon;
  if (!icon || typeof icon !== 'object') return null;
  const i = icon as NotionAny;
  if (i.type === 'emoji' && typeof i.emoji === 'string') return i.emoji;
  if (i.type === 'external' && i.external && typeof i.external === 'object') {
    const url = (i.external as NotionAny).url;
    if (typeof url === 'string') return url;
  }
  if (i.type === 'file' && i.file && typeof i.file === 'object') {
    const url = (i.file as NotionAny).url;
    if (typeof url === 'string') return url;
  }
  return null;
}

function readPlainText(rich: unknown): string {
  if (!Array.isArray(rich)) return '';
  return rich
    .map((node) => {
      if (!node || typeof node !== 'object') return '';
      const v = (node as NotionAny).plain_text;
      return typeof v === 'string' ? v : '';
    })
    .join('')
    .trim();
}

function readTitle(item: NotionAny, type: 'page' | 'database'): string {
  if (type === 'database') {
    const t = item.title;
    const text = readPlainText(t);
    if (text) return text;
  }
  const props = item.properties;
  if (props && typeof props === 'object') {
    for (const value of Object.values(props as NotionAny)) {
      if (!value || typeof value !== 'object') continue;
      const p = value as NotionAny;
      if (p.type === 'title' && Array.isArray(p.title)) {
        const text = readPlainText(p.title);
        if (text) return text;
      }
    }
  }
  return 'Untitled';
}

function mapResult(item: NotionAny): SearchResult | null {
  const type = readObjectType(item);
  if (!type) return null;
  const id = readId(item);
  if (!id) return null;
  return {
    id,
    type,
    title: readTitle(item, type),
    url: readUrl(item),
    icon: readIcon(item),
  };
}

function demoResults(q: string, type?: 'page' | 'database'): SearchResult[] {
  const filtered = type ? DEMO_RESULTS.filter((r) => r.type === type) : DEMO_RESULTS;
  const q2 = q.toLowerCase();
  return q2 ? filtered.filter((r) => r.title.toLowerCase().includes(q2)) : filtered;
}

export async function GET(request: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return apiError('unauthorized', 'Not signed in.');

  const url = new URL(request.url);
  const q = url.searchParams.get('q')?.trim() ?? '';
  const typeParam = url.searchParams.get('type');
  const type: 'page' | 'database' | undefined =
    typeParam === 'page' || typeParam === 'database' ? typeParam : undefined;

  const demoOn = process.env.ENABLE_DEMO_FALLBACK === 'true';

  try {
    const raw = await searchForUser(user.id, q, type);
    const items = Array.isArray((raw as NotionAny).results)
      ? ((raw as NotionAny).results as NotionAny[])
      : [];
    const results = items
      .map(mapResult)
      .filter((r): r is SearchResult => r !== null);
    return NextResponse.json({ results });
  } catch (err) {
    if (err instanceof ServiceError && err.code === 'not_configured') {
      if (demoOn) {
        return NextResponse.json({ results: demoResults(q, type) });
      }
      return apiError(
        'not_configured',
        'Notion is not connected. Connect your workspace from /app/extensions.',
      );
    }
    const msg = err instanceof Error ? err.message : 'Notion search failed.';
    return apiError('upstream_failed', 'Notion search failed.', {
      details: msg,
      retryable: true,
    });
  }
}
