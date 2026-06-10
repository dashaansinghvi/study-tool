# VoiceBridge — Setup

## Prerequisites

- Node 18+ (this repo built with Node 25)
- npm (committed `package-lock.json`)
- A Supabase project (this repo uses project ref `efofjmsknrxkbcmhhssn`)

## First-time setup

```bash
git clone https://github.com/Bluyen56/MayHackathon.git
cd MayHackathon
cp .env.example .env.local
# fill in .env.local — at minimum the three SUPABASE vars
npm install
```

### ToughTongueAI embed URL

The voice-agent iframe is configured by `NEXT_PUBLIC_TTAI_IFRAME_SRC` in
`.env.local`. Copy the embed URL straight from the ToughTongueAI scenario
dashboard — it looks like:

```
https://app.toughtongueai.com/embed/<scenario-id>?skipPrecheck=true
```

`TTAIRecorder` reads `NEXT_PUBLIC_TTAI_IFRAME_SRC` first; if it is empty,
it falls back to building a URL from the legacy `NEXT_PUBLIC_TTAI_SCENARIO_ID`.
The server-only `TTAI_API_KEY` is never exposed to the browser and the
embed URL itself is never written to logs.

### ToughTongueAI webhook intake

After the conversation confirms, the scenario calls a TTAI Custom Function
which POSTs to `/api/voicebridge/intake`. Two server-only env vars wire it up:

- `TTAI_WEBHOOK_SECRET` — long random string. The Custom Function must send
  this as the `x-voicebridge-secret` header; the route returns `401`
  otherwise.
- `TTAI_DEMO_USER_EMAIL` — email of the Supabase user the webhook-created
  notes should belong to. The route uses the service role to look this user
  up and attribute the note to them (the webhook host has no cookie).

See `docs/toughtongue-scenario.md` for the exact dashboard configuration.

### Smoke test the webhook intake with curl

With the dev server running on `http://localhost:3000` and the two env vars
above filled in:

```bash
curl -sS -X POST http://localhost:3000/api/voicebridge/intake \
  -H "Content-Type: application/json" \
  -H "x-voicebridge-secret: $TTAI_WEBHOOK_SECRET" \
  -d '{
    "note_content": "Meeting with Hillary about the VoiceBridge pitch. Send the deck draft by Friday.",
    "destination_provider": "notion",
    "destination_name": "Demo notes",
    "add_date": true,
    "extract_tasks": true,
    "confirmed": true,
    "summary": "Hillary VoiceBridge pitch meeting",
    "missing_fields": [],
    "transcript": null,
    "raw": { "source": "curl" }
  }'
```

A successful call returns
`{ "ok": true, "note_id": "<uuid>", "session_id": "<uuid>", "processing_status": "processed" }`.
The intake route auto-processes the note in-band (Claude or demo fallback)
so it lands as `status='processed'` with title, summary, content, and
extracted tasks already populated. If processing failed, `processing_status`
is `"error"` and a `processing_error` field is included — the note still
exists and can be re-processed from the note page.

Sign in as `TTAI_DEMO_USER_EMAIL`, open `/app/record`, click **Open latest
processed note**, and you should land on the freshly processed note. The
manual **Process note** button on the note page still works for re-processing
or for notes created via `/api/sessions/ingest` (the manual-paste path).

Common failure modes:

- `401 unauthorized` — `x-voicebridge-secret` header missing or doesn't
  match `TTAI_WEBHOOK_SECRET`.
- `400 bad_request` with `confirmed is not true` — the agent fired the
  function before the user confirmed. Move the Custom Function trigger.
- `404 not_found` — `TTAI_DEMO_USER_EMAIL` doesn't match any signed-up
  Supabase user; sign in once with that email first.

## Database

Apply the migration via the Supabase SQL Editor (no CLI needed for hackathon):

1. Sign in to https://supabase.com/dashboard and open project `efofjmsknrxkbcmhhssn`.
2. In the left sidebar click **SQL Editor**, then **+ New query**.
3. Open `supabase/migrations/0001_init.sql` in this repo, select all (Cmd+A), and copy.
4. Paste into the SQL Editor and click **Run** (or Cmd+Enter).
5. Confirm the query reports success with no red errors. You should see "Success. No rows returned."
6. Verify in **Database → Tables** that the following six tables exist under the `public` schema:
   `profiles`, `sessions`, `notes`, `destinations`, `integrations`, `exports`.
7. Optional sanity check — run this in the SQL Editor:
   ```sql
   select tablename, rowsecurity from pg_tables where schemaname = 'public' order by tablename;
   ```
   Every row should show `rowsecurity = true`.

The migration is **idempotent** — safe to re-paste if you make a change. It uses `create table if not exists`, `drop policy if exists` + `create policy`, and `create or replace function`, so re-running won't error out (but it also won't add new columns to existing tables — for schema changes during dev, drop the affected table first or write a new migration file).

This creates all six tables, RLS policies, the `handle_new_user` trigger (auto-creates a `profiles` row on signup, runs with `security definer set search_path = public`), and `updated_at` triggers on every table that has that column.

## Auth

In the Supabase dashboard → **Authentication → Providers → Email**:

- Toggle **Email** ON.
- For hackathon smoothness, toggle **Confirm email** OFF (magic links arrive immediately, no confirmation step). For production turn it back on.
- Under **URL Configuration**: add `http://localhost:3000/auth/callback` to "Redirect URLs". For Vercel: add the deployed URL too.

## Run

```bash
npm run dev      # http://localhost:3000
npm run lint
npm run build
```

## Test the auth + onboarding shell (Phase 1.5)

1. `npm run dev` and open http://localhost:3000.
2. The landing page renders with the magic-link form. Enter your email and click **Send magic link**.
3. Check your inbox (or the Supabase **Authentication → Users** page) for the magic link. Click it — you should land on `/auth/callback` and then be redirected to `/app/record`.
4. First sign-in lands on `/app/onboarding` instead (the gated layout sees `profiles.onboarded_at = null`). Enter a display name and submit — you'll be redirected to `/app/record`.
5. The `/app/record` page renders the manual paste textarea and a placeholder for the voice recorder. Clicking **Create note from transcript** shows a "backend ingest comes in Phase 2" notice — the UI is wired but no network call happens yet.
6. `/app/notes` shows an empty-state until Phase 2 starts creating real notes.
7. The **Sign out** button in the header clears the session and returns to `/`.

If a redirect loops or fails:

- The migration must be applied (`profiles` table exists and the `handle_new_user` trigger fires on signup).
- The Supabase Auth → URL Configuration → Redirect URLs must include `http://localhost:3000/auth/callback`.

## Smoke test the manual happy path (Phase 3)

In a browser:

1. Sign in via the landing-page magic link.
2. Visit `/app/destinations` and add a destination. Two ways:
   - **Search Notion** — type a query, pick a result, click **Add destination**. With `ENABLE_DEMO_FALLBACK=true` and no Notion token, you'll see 2–3 canned demo destinations to choose from.
   - **Paste ID** — paste a Notion page or database UUID. For demo mode any UUID works; for a real export it must be a page/database shared with your integration.
   Tick **Set as default** to skip the destination picker on every export.
3. Visit `/app/record`, paste a transcript, click **Create note from transcript**. You're redirected to `/app/notes/<id>` with the note in `draft` status.
4. Click **Process note**. Status flips to `processing` then `processed` (5–15s with a real key, <1s in demo mode). Title, summary, content, and any extracted tasks populate.
5. The destination picker shows your destinations (default first). Pick one, click **Export preview**. In demo mode you'll see `demo_preview` with the payload stored on the export row; with a real `NOTION_INTERNAL_TOKEN_OPTIONAL` you'll get a clickable Notion URL.

You can also drive the same flow from the CLI:

```bash
export SB_COOKIE='sb-<ref>-auth-token=<value>'   # see DevTools → Application → Cookies
node scripts/smoke-manual-flow.mjs               # me → destinations → ingest → process → export
```

The script auto-creates a `Smoke test page` destination if you don't have one yet. In demo mode (`ENABLE_DEMO_FALLBACK=true`), the whole flow works end-to-end with no Anthropic, no TTAI, and no Notion key.

### Browser support for the voice agent

The ToughTongue voice widget on `/app/record` works best on **desktop
Chrome**, but the manual paste tab is always available as a fallback. On
iPhone, **use Safari** — Chrome for iOS sometimes shows a "browser not
supported" error because mic permissions inside iOS's Chrome wrapper don't
always surface the way TTAI expects. In-app browsers (Twitter, LinkedIn,
Slack, Instagram, etc.) often fail the same way; tell users to "open in
browser." See [`docs/toughtongue-scenario.md`](./toughtongue-scenario.md#browser-compatibility)
for the full matrix.

VoiceBridge does not block mobile users automatically — if the iframe
can't get mic access, the user can switch to the **Paste transcript** tab
and submit text directly. The record-page UI carries a short
non-alarming line that says exactly that.

### Notion integration caveat

If you set a real `NOTION_INTERNAL_TOKEN_OPTIONAL`, the search picker only shows pages/databases that the user has **explicitly shared with the integration** (Notion's internal-integration security model). For each Notion page or database you want to export to: open it → **⋯** menu → **Add connections** → pick your integration. Or use the **Paste ID** tab and skip search entirely.

### AI processing provider

`/api/notes/[id]/process` runs a structured-output LLM call against the
linked session's transcript. Choose the provider with `AI_PROVIDER`:

| `AI_PROVIDER` | What runs | Required env |
|---|---|---|
| `anthropic` (or unset with an Anthropic key) | Claude via the Messages API + forced tool use | `ANTHROPIC_API_KEY` (+ optional `CLAUDE_MODEL`, default `claude-sonnet-4-6`) |
| `gemini` (or unset with a Gemini key) | Gemini via the Generative Language REST API with `responseSchema` JSON | `GEMINI_API_KEY` (+ optional `GEMINI_MODEL`, default `gemini-2.5-flash`) |
| `demo` (or any provider whose key is missing, **only when** `ENABLE_DEMO_FALLBACK=true`) | Deterministic fabricated output, `notes.model='demo-fallback'`, `summary` prefixed `[demo fallback]` | none |

Provider keys never reach the browser — `lib/{claude,gemini,ai-provider}.ts`
all start with `import 'server-only'`. The chosen model id is written into
`notes.model` so each note records which provider produced it. The note
detail page surfaces this next to the status pill, and `/app/extensions`
shows a small "AI processing: …" indicator so operators can confirm at a
glance.

#### Manual smoke checklist for Gemini

After setting `AI_PROVIDER=gemini`, `GEMINI_API_KEY`, and (optionally)
`GEMINI_MODEL=gemini-2.5-flash` on Vercel and redeploying:

1. POST to the webhook with `extract_tasks: true` (the smoke script in
   `scripts/smoke-production-webhook.mjs` does this):
   ```bash
   TTAI_WEBHOOK_SECRET=… VOICEBRIDGE_BASE_URL=https://YOUR-DOMAIN \
     node scripts/smoke-production-webhook.mjs
   ```
   Expect `processing_status: "processed"` and `model` on the saved note to
   start with `gemini-` (open `/app/notes/<id>` to confirm).
2. POST a second payload with `extract_tasks: false` (edit the script or
   pipe a JSON body via curl). Open the note → the **Tasks** section must
   be empty AND the cleaned markdown must NOT contain an "Extracted
   tasks" / "Action items" section.
3. Open `/app/extensions` → the header indicator reads **AI processing:
   Gemini**.

If processing returns `error`, check the message — common Gemini failures
are `GEMINI_API_KEY` missing/invalid (`HTTP 400` from the API) or the
model id being unavailable to your project.

### Notion OAuth (production path)

For real per-user connections, set up a Notion **Public** integration and
wire its OAuth flow. The full checklist (Notion dashboard config,
`INTEGRATION_ENCRYPTION_KEY` generation, Vercel env vars, migration apply,
end-to-end test) is in [`docs/notion-oauth.md`](./notion-oauth.md). Once the
user clicks **Connect Notion** on `/app/extensions`, their workspace token
takes priority over `NOTION_INTERNAL_TOKEN_OPTIONAL` for every Notion API
call.

## Deploy to Vercel

This is the full deploy checklist — every step is required for password
auth + the ToughTongue webhook to work in production.

1. **Push `main` to GitHub.** Vercel pulls from the connected repo.
2. **Link / connect the project.** In the Vercel dashboard pick **Import
   Project → GitHub** and select `Bluyen56/MayHackathon` (or run
   `vercel link` locally).
3. **Set Vercel environment variables** (Settings → Environment Variables
   → add to **Production** and **Preview**). Copy the values out of your
   `.env.local`; never paste secrets into chat or commit them. The required
   keys, with the same names as `.env.example`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ENABLE_DEMO_FALLBACK` (recommend `false` for the live demo, `true`
     only if you want the canned outputs)
   - `FEATURE_TTAI_WEBHOOK` (leave `false` — the scaffold route at
     `/api/ttai/webhook` is replaced by `/api/voicebridge/intake`)
   - `NEXT_PUBLIC_TTAI_IFRAME_SRC` (the full
     `https://app.toughtongueai.com/embed/<scenario>?skipPrecheck=true`)
   - `NEXT_PUBLIC_TTAI_SCENARIO_ID` (optional fallback for the legacy URL
     builder)
   - `TTAI_WEBHOOK_SECRET` (server-only — must match the value sent by the
     TTAI Custom Function)
   - `TTAI_DEMO_USER_EMAIL` (server-only — the Supabase user the webhook
     attributes notes to)
   - `NOTION_CLIENT_ID` (server-only; required for per-user Notion OAuth)
   - `NOTION_CLIENT_SECRET` (server-only; required for per-user Notion OAuth)
   - `NOTION_REDIRECT_URI` (e.g. `https://YOUR-VERCEL-DOMAIN/api/integrations/notion/callback`; must match the value registered on the Notion integration)
   - `INTEGRATION_ENCRYPTION_KEY` (server-only; required to store OAuth tokens — generate via `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`)
   - `NOTION_INTERNAL_TOKEN_OPTIONAL` (server-only; optional — fallback only)
   - `AI_PROVIDER` (`anthropic`, `gemini`, or `demo`; recommended in production)
   - `ANTHROPIC_API_KEY` (server-only; required when `AI_PROVIDER=anthropic`)
   - `CLAUDE_MODEL` (optional; defaults to `claude-sonnet-4-6`)
   - `GEMINI_API_KEY` (server-only; required when `AI_PROVIDER=gemini`)
   - `GEMINI_MODEL` (optional; defaults to `gemini-2.5-flash`)
   - `BILLING_ENFORCEMENT` (`off` until Stripe is wired and verified — see
     [`docs/billing.md`](./billing.md))
   - `STRIPE_SECRET_KEY`, `STRIPE_PAYG_PRICE_ID` (points at the VoiceBridge
     Pro $12/month recurring price), `STRIPE_WEBHOOK_SECRET`
     (server-only; required when `BILLING_ENFORCEMENT=on`)
   - `VOICEBRIDGE_PRO_MONTHLY_PRICE_USD`,
     `VOICEBRIDGE_PRO_FAIR_USE_MINUTES`, `FREE_TRIAL_SECONDS`,
     `NEW_ACCOUNT_PAID_MINUTE_CAP`, `APP_TIMEZONE` (optional copy /
     threshold knobs — defaults `12`, `200`, `120`, `30`,
     `America/Costa_Rica`). `PRICE_CENTS_PER_MINUTE` is retained as an
     internal analytics knob only; do not surface it in UI.
4. **Add the Supabase redirect URL.** In the Supabase dashboard →
   **Authentication → URL Configuration → Redirect URLs**, add:
   ```
   https://YOUR-VERCEL-DOMAIN/auth/callback
   ```
   Keep `http://localhost:3000/auth/callback` for local development.
5. **Deploy.** Trigger a Production deploy from the dashboard, or run
   `vercel --prod` locally.
6. **Update the ToughTongue Custom Function URL.** In the TTAI dashboard,
   open the scenario's `send_to_voicebridge` function and change the URL to:
   ```
   https://YOUR-VERCEL-DOMAIN/api/voicebridge/intake
   ```
   Re-confirm the headers — `Content-Type: application/json` and
   `x-voicebridge-secret: <same value as TTAI_WEBHOOK_SECRET on Vercel>`.
7. **End-to-end smoke test against production:**
   1. Open `https://YOUR-VERCEL-DOMAIN/register`, create an account with
      the email that matches `TTAI_DEMO_USER_EMAIL`, finish onboarding.
      You should land on `/app/record`.
   2. Sign out, then sign back in at `/login` — confirms password auth
      survives a fresh session.
   3. Run a full ToughTongue voice session inside the iframe through to
      confirmation.
   4. Click **Open latest voice note** on `/app/record`. You should land on
      `/app/notes/<id>` with a draft note populated from the webhook body.
   5. Click **Process note** and (if Notion is wired) **Export preview**.
