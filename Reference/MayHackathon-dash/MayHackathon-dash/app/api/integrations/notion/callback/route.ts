import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { encryptSecret, isEncryptionConfigured } from '@/lib/integration-crypto';

// GET /api/integrations/notion/callback?code=...&state=...
//
// Server-side OAuth code exchange. On success: encrypted token row in
// connected_accounts + redirect to /app/extensions?notion=connected.
// On any failure: /app/extensions?notion=error (no plaintext token ever
// touches a log line — only error codes and the public bot_id).

const NOTION_TOKEN_URL = 'https://api.notion.com/v1/oauth/token';

type TokenResponse = {
  access_token?: string;
  refresh_token?: string | null;
  token_type?: string;
  bot_id?: string;
  workspace_id?: string;
  workspace_name?: string;
  workspace_icon?: string | null;
  owner?: unknown;
  duplicated_template_id?: string | null;
  error?: string;
  error_description?: string;
};

function postOauthRedirect(
  request: Request,
  basePath: string | null,
  params: Record<string, string>,
): NextResponse {
  // Validate the base path so a tampered oauth_states.redirect_after never
  // sends the user off-origin. Anything not starting with /app/ falls back
  // to /app/extensions.
  const safe =
    basePath && basePath.startsWith('/app/') && !basePath.includes('://')
      ? basePath
      : '/app/extensions';
  const url = new URL(safe, new URL(request.url).origin);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return NextResponse.redirect(url);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const oauthError = url.searchParams.get('error');

  if (oauthError) {
    // Most common: user clicked "Cancel" → access_denied. Treat as a clean
    // dismissal and surface a friendly status, not the raw OAuth code.
    return postOauthRedirect(request, null, { notion: 'error' });
  }
  if (!code || !state) {
    return postOauthRedirect(request, null, { notion: 'error' });
  }

  const clientId = process.env.NOTION_CLIENT_ID;
  const clientSecret = process.env.NOTION_CLIENT_SECRET;
  const redirectUri = process.env.NOTION_REDIRECT_URI;
  if (!clientId || !clientSecret || !redirectUri) {
    return postOauthRedirect(request, null, { notion: 'not_configured' });
  }
  if (!isEncryptionConfigured()) {
    return postOauthRedirect(request, null, { notion: 'not_configured' });
  }

  // Verify the caller is still signed in as the user who initiated the flow.
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    const login = new URL('/login', url.origin);
    login.searchParams.set('next', '/app/extensions');
    return NextResponse.redirect(login);
  }

  const admin = createSupabaseAdminClient();

  // Validate state. Service-role read; oauth_states has no anon policies.
  const { data, error: stateError } = await admin
    .from('oauth_states')
    .select('state, user_id, provider, expires_at, consumed_at, redirect_after')
    .eq('state', state)
    .maybeSingle();

  const stateRow = data as {
    state: string;
    user_id: string;
    provider: string;
    expires_at: string;
    consumed_at: string | null;
    redirect_after: string | null;
  } | null;

  if (stateError || !stateRow) {
    return postOauthRedirect(request, null, { notion: 'error' });
  }
  if (stateRow.user_id !== user.id)
    return postOauthRedirect(request, stateRow.redirect_after, { notion: 'error' });
  if (stateRow.provider !== 'notion')
    return postOauthRedirect(request, stateRow.redirect_after, { notion: 'error' });
  if (stateRow.consumed_at)
    return postOauthRedirect(request, stateRow.redirect_after, { notion: 'error' });
  if (new Date(stateRow.expires_at).getTime() < Date.now()) {
    return postOauthRedirect(request, stateRow.redirect_after, { notion: 'error' });
  }

  const returnPath = stateRow.redirect_after;

  // Exchange code → token. HTTP Basic with client_id:client_secret.
  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  let token: TokenResponse;
  try {
    const res = await fetch(NOTION_TOKEN_URL, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basic}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
      }),
    });
    const parsed = (await res.json().catch(() => ({}))) as TokenResponse;
    if (!res.ok || !parsed.access_token) {
      // Log the upstream code, never the body — it may echo the (one-shot) code.
      console.error(
        '[notion/callback] token exchange failed',
        res.status,
        parsed.error ?? 'unknown_error',
      );
      return postOauthRedirect(request, returnPath, { notion: 'error' });
    }
    token = parsed;
  } catch (err) {
    console.error(
      '[notion/callback] token exchange threw',
      err instanceof Error ? err.message : 'unknown',
    );
    return postOauthRedirect(request, returnPath, { notion: 'error' });
  }

  // Encrypt secrets before they touch Supabase.
  let accessEncrypted: string;
  let refreshEncrypted: string | null = null;
  try {
    accessEncrypted = encryptSecret(token.access_token!);
    if (typeof token.refresh_token === 'string' && token.refresh_token.length > 0) {
      refreshEncrypted = encryptSecret(token.refresh_token);
    }
  } catch (err) {
    console.error(
      '[notion/callback] token encryption failed',
      err instanceof Error ? err.message : 'unknown',
    );
    return postOauthRedirect(request, returnPath, { notion: 'error' });
  }

  // Redact the secret-bearing fields from `raw` before persisting it.
  const rawForStorage: Record<string, unknown> = { ...token };
  delete rawForStorage.access_token;
  delete rawForStorage.refresh_token;

  const ownerJson =
    token.owner && typeof token.owner === 'object'
      ? (token.owner as Record<string, unknown>)
      : null;

  const { error: upsertError } = await admin.from('connected_accounts').upsert(
    {
      user_id: user.id,
      provider: 'notion',
      access_token_encrypted: accessEncrypted,
      refresh_token_encrypted: refreshEncrypted,
      token_type: token.token_type ?? null,
      bot_id: token.bot_id ?? null,
      workspace_id: token.workspace_id ?? null,
      workspace_name: token.workspace_name ?? null,
      workspace_icon: token.workspace_icon ?? null,
      owner: ownerJson,
      duplicated_template_id: token.duplicated_template_id ?? null,
      raw: rawForStorage,
    },
    { onConflict: 'user_id,provider,workspace_id' },
  );

  if (upsertError) {
    console.error('[notion/callback] upsert failed', upsertError.message);
    return postOauthRedirect(request, returnPath, { notion: 'error' });
  }

  // Mark state consumed — same row, single-shot.
  await admin
    .from('oauth_states')
    .update({ consumed_at: new Date().toISOString() })
    .eq('state', state);

  return postOauthRedirect(request, returnPath, { notion: 'connected' });
}
