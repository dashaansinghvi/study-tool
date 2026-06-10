import { NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { isEncryptionConfigured } from '@/lib/integration-crypto';

// GET /api/integrations/notion/start
//
// Authenticated. Generates a CSRF `state`, persists it server-side, and
// redirects the browser to Notion's authorization endpoint. The browser
// returns to /api/integrations/notion/callback with `code` and `state`.
//
// Misconfiguration is surfaced to the UI as a query param, not a 500.

const NOTION_AUTH_URL = 'https://api.notion.com/v1/oauth/authorize';
const STATE_TTL_MS = 10 * 60 * 1000;

function extensionsRedirect(request: Request, params: Record<string, string>): NextResponse {
  const url = new URL('/app/extensions', new URL(request.url).origin);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return NextResponse.redirect(url);
}

/**
 * Accept `?return=` only if it's a same-origin app path. Anything else
 * silently falls back to `/app/extensions` — protects against open-redirect
 * abuse via the OAuth state row.
 */
function pickReturnPath(raw: string | null): string {
  const FALLBACK = '/app/extensions';
  if (!raw) return FALLBACK;
  // Must be a relative path starting with /app/ — no protocol, no //netloc.
  if (!raw.startsWith('/app/')) return FALLBACK;
  if (raw.includes('://') || raw.startsWith('//')) return FALLBACK;
  // Cap length so a giant param can't bloat the row.
  if (raw.length > 256) return FALLBACK;
  return raw;
}

export async function GET(request: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    // Send the user to login, then back to extensions when they return.
    const login = new URL('/login', new URL(request.url).origin);
    login.searchParams.set('next', '/app/extensions');
    return NextResponse.redirect(login);
  }

  const clientId = process.env.NOTION_CLIENT_ID;
  const clientSecret = process.env.NOTION_CLIENT_SECRET;
  const redirectUri = process.env.NOTION_REDIRECT_URI;
  if (!clientId || !clientSecret || !redirectUri) {
    return extensionsRedirect(request, { notion: 'not_configured' });
  }
  if (!isEncryptionConfigured()) {
    return extensionsRedirect(request, { notion: 'not_configured' });
  }

  const returnParam = new URL(request.url).searchParams.get('return');
  const returnPath = pickReturnPath(returnParam);

  const state = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + STATE_TTL_MS).toISOString();

  const admin = createSupabaseAdminClient();
  const { error: insertError } = await admin.from('oauth_states').insert({
    state,
    user_id: user.id,
    provider: 'notion',
    redirect_after: returnPath,
    expires_at: expiresAt,
  });
  if (insertError) {
    return extensionsRedirect(request, { notion: 'error' });
  }

  const authUrl = new URL(NOTION_AUTH_URL);
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('owner', 'user');
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('state', state);

  return NextResponse.redirect(authUrl);
}
