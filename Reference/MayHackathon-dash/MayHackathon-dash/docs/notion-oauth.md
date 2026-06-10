# VoiceBridge — Notion OAuth

VoiceBridge's first real marketable connector. Each user authorizes their own
Notion workspace; we store an encrypted access token in Supabase and use it
for every Notion API call made on their behalf.

## What you need to do once (operator)

### 1. Create a public Notion integration

1. Sign in to https://www.notion.so/my-integrations.
2. **+ New integration** → choose **Public** (not Internal).
3. Fill in the basics (name, logo, etc.). Capabilities can stay default; the
   integration needs **Read content**, **Insert content**, and **Update content**
   for exports. The user grants page access at consent time.
4. Under **OAuth Domain & URIs → Redirect URIs**, add **exactly** the
   production callback URL:
   ```
   https://www.voicebridgeai.xyz/api/integrations/notion/callback
   ```
   Also register `http://localhost:3000/api/integrations/notion/callback`
   for local dev. If the legacy Vercel preview domain
   (`https://voicebridge-demo.vercel.app/api/integrations/notion/callback`)
   is still in use for staging, leave it registered as well — Notion
   accepts multiple redirect URIs per integration.
5. Copy the **OAuth client ID** and **OAuth client secret**. The client secret
   is shown once — store it in your password manager.

### 2. Generate an encryption key

Used to encrypt OAuth tokens at rest. 32 bytes of cryptographically random
data, base64-encoded:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Save the output — that's your `INTEGRATION_ENCRYPTION_KEY`.

> **Rotation note:** if you change this key, every existing
> `connected_accounts.access_token_encrypted` value becomes undecryptable.
> Users will need to reconnect. Don't change it casually.

### 3. Add the env vars (Vercel + .env.local)

In **Vercel → Settings → Environment Variables**, add to both **Production**
and **Preview**:

| Name | Value |
|---|---|
| `NOTION_CLIENT_ID` | from step 1 |
| `NOTION_CLIENT_SECRET` | from step 1 |
| `NOTION_REDIRECT_URI` | `https://www.voicebridgeai.xyz/api/integrations/notion/callback` (legacy staging value: `https://voicebridge-demo.vercel.app/api/integrations/notion/callback`) |
| `INTEGRATION_ENCRYPTION_KEY` | from step 2 |

Keep `NOTION_INTERNAL_TOKEN_OPTIONAL` if you still want a demo fallback for
users who haven't connected yet (it stays as the second-priority token). For
local dev mirror the same values into `.env.local` (use the localhost redirect
URI in both Notion and `.env.local`).

### 4. Apply the migration

In Supabase **SQL Editor**, run `supabase/migrations/0002_notion_oauth.sql`.
Verify after running:

```sql
select tablename from pg_tables
where schemaname = 'public'
  and tablename in ('connected_accounts', 'oauth_states');

select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'destinations'
  and column_name in ('connected_account_id', 'default_export_mode');

select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'exports'
  and column_name = 'export_mode';
```

Each query should return the expected rows. RLS on `connected_accounts`
allows **SELECT** and **DELETE** for owners only — writes go through the
server using the service role.

### 5. Redeploy

Trigger a new Production deploy on Vercel so the new env vars are in scope.

## What the user does

1. Sign in to VoiceBridge.
2. Visit **/app/extensions** → the Notion card shows **Not connected**.
3. Click **Connect Notion** → Notion's consent screen opens. Pick the pages /
   databases they want to share with VoiceBridge.
4. They land back on `/app/extensions?notion=connected`. The Notion card now
   shows their workspace name and a **Disconnect** button.
5. Visit **/app/destinations**:
   - **Search Notion** now lists their own pages/databases (the OAuth token
     scope, not the internal-integration scope).
   - Pick a result, choose **Default export mode**:
     - **Create new** — every export creates a new child page (or database row).
     - **Append** — every export appends to the same parent page. Disabled
       for database destinations.
   - Optionally tick **Set as default** so this destination is preselected on
     the note page.
6. Process a note (`/app/notes/<id>` → **Process note**).
7. **Export preview**:
   - The note page exposes a **Create new / Append** toggle that defaults to
     the destination's `default_export_mode`. The user can override per-export.
   - On success: real Notion page or appended blocks; `exports.status='exported'`,
     `external_url` populated (for create_new + page).

## Disconnect

`/app/extensions` → **Disconnect** → calls `POST /api/integrations/notion/disconnect`.
Deletes the user's `connected_accounts` row. Their destinations survive (the
foreign key is `ON DELETE SET NULL`) but exports fall back to the internal
token / demo path until they reconnect.

## Common failure modes

| Symptom | Cause | Fix |
|---|---|---|
| Click **Connect Notion** → instant redirect to `?notion=not_configured` | One of `NOTION_CLIENT_ID`, `NOTION_CLIENT_SECRET`, `NOTION_REDIRECT_URI`, or `INTEGRATION_ENCRYPTION_KEY` is missing on the deployed env. | Set the missing var in Vercel, redeploy. |
| Notion shows "Invalid redirect URI" | The `NOTION_REDIRECT_URI` env var doesn't match what's registered on the integration *byte-for-byte*. | Re-paste the URI on both sides; mind the trailing slash. |
| Land on `?notion=error` after consent | State expired (>10 min), state was reused, or the token-exchange call failed. | Click **Connect Notion** again; check Vercel logs for the `[notion/callback]` line for the upstream code. |
| Export returns `Notion is not connected.` | User disconnected, or the OAuth token decryption failed (e.g., `INTEGRATION_ENCRYPTION_KEY` was rotated). | User reconnects from `/app/extensions`. |
| Append + database returns 400 | Append targets blocks, not database rows. | Switch to **Create new** for that destination. |
| Search picker is empty | The user authorized VoiceBridge but didn't grant access to any pages. | Reconnect and pick at least one page or database, or use the **Paste ID** tab. |

## Security invariants

- The client secret is **server-only**: only `app/api/integrations/notion/*`
  reads it; nothing in `app/(app)` or `components/*` references it.
- OAuth tokens never appear in logs. The callback route logs upstream error
  codes only, never the raw token or the full upstream JSON body.
- `connected_accounts.access_token_encrypted` is AES-256-GCM at rest. The key
  lives in `INTEGRATION_ENCRYPTION_KEY` and is loaded by
  `lib/integration-crypto.ts`. Decryption throws `ServiceError` on tamper.
- Owner-only RLS on `connected_accounts` means a leaked anon key cannot read
  another user's encrypted token; writes are server-side via the service role
  only (no owner INSERT/UPDATE policy is intentionally defined).
- `oauth_states` has RLS enabled but **no policies** — only the service role
  can read or write the CSRF table.
- The `state` value is 32 bytes of `crypto.randomBytes` (base64url). It's
  single-shot — `consumed_at` is set on success and re-using it returns an
  error.
