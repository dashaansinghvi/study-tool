# VoiceBridge — API Contracts

> Read this before writing frontend code. **Do not invent fields** — if a field isn't documented here, it doesn't exist yet.

## Implementation status

| Route | Status |
|---|---|
| `GET /api/me` | ✅ implemented (Phase 1) |
| `GET /auth/callback` | ✅ implemented (Phase 1) |
| Direct Supabase reads | ✅ live (RLS-scoped; queries below are exact) |
| `POST /api/sessions/ingest` | ✅ implemented. `source='manual_paste'` always works. `source='toughtongue'` accepts the conversational TTAI payload `{ sessionId, transcript?, structuredFields?, raw? }`. With `TTAI_API_KEY` set the server fetches the session (TODO(verify) — see `lib/ttai.ts`). Without it, returns 503 unless `ENABLE_DEMO_FALLBACK=true`, which produces a canned **conversational** transcript (agent ↔ user turns) and persists session+note exactly like manual paste. |
| `POST /api/notes/[id]/process` | ✅ implemented (Phase 2). Real Claude when `ANTHROPIC_API_KEY` is set; deterministic `model='demo-fallback'` output when key missing AND `ENABLE_DEMO_FALLBACK=true`. |
| `POST /api/notes/[id]/export` | ✅ implemented (Phase 2). Real Notion when token set → `status='exported'`. Token missing AND demo on → `status='demo_preview'`, `demo_mode=true`. Token missing AND demo off → `503 not_configured`. |
| `GET / POST /api/destinations` | ✅ implemented (Phase 3). Owner-only via RLS + explicit ownership check. POST flips prior default to false when `is_default=true`. |
| `PATCH / DELETE /api/destinations/[id]` | ✅ implemented (Phase 3). Ownership re-verified before mutating. Delete is hard-delete; `exports.destination_id` is `on delete set null`. |
| `GET /api/notion/search` | ✅ implemented (Phase 3). Real Notion when token set. Token missing AND demo on → 2–3 canned demo destinations with `demo:true`. Token missing AND demo off → `503 not_configured`. |
| `GET /api/integrations/notion/start` | ✅ implemented. Auth required. Generates a CSRF state, persists in `oauth_states` (service role), redirects to Notion. Misconfig → `/app/extensions?notion=not_configured`. |
| `GET /api/integrations/notion/callback` | ✅ implemented. Validates state (user/provider/expiry/consumed), exchanges code for token via HTTP Basic, encrypts tokens (AES-256-GCM), upserts `connected_accounts`. Redirects to `/app/extensions?notion={connected,error,not_configured}`. Never logs tokens. |
| `POST /api/integrations/notion/disconnect` | ✅ implemented. Deletes the caller's `connected_accounts` row(s) for Notion. Returns `{ ok: true }`. |
| `POST /api/ttai/webhook` | ⏳ scaffold-only (501) — post-hackathon |

**Frontend shell** (`/`, `/app/onboarding`, `/app/record`, `/app/notes`, `/app/notes/[id]`, `/app/destinations`) is live. As of Phase 2, the Record page POSTs to `/api/sessions/ingest` and redirects to the note detail page on success. The note detail page exposes **Process note** and **Export preview** buttons; the destination picker shows the user's destinations (default first) or, if none exist, an inline link to `/app/destinations` to add one. Phase 3 adds the `/app/destinations` page with Search Notion / Paste ID flows.

## Conventions

- **Method + path** as written. App Router params are bracketed (e.g. `/api/notes/[id]/process`).
- **Auth:** "required" means a valid Supabase session cookie. Without it: `401 unauthorized`.
- **Bodies and responses are JSON.** `Content-Type: application/json` everywhere.
- **All non-2xx errors share the envelope** below.

## Error envelope

```ts
type ApiError = {
  error: {
    code:
      | 'unauthorized'      // 401
      | 'forbidden'         // 403
      | 'not_found'         // 404
      | 'bad_request'       // 400
      | 'not_configured'    // 503 — required API key missing and demo fallback off
      | 'upstream_failed'   // 502 — Claude / TTAI / Notion failed
      | 'conflict'          // 409
      | 'internal';         // 500
    message: string;        // safe to display to user
    retryable?: boolean;
    details?: unknown;      // dev-mode only
  };
};
```

## Demo-mode rule

`ENABLE_DEMO_FALLBACK=true` (env) is the only switch that allows missing-key routes to return fake output. When it's `false` (default), missing keys cause `503 not_configured`. **Demo outputs always carry a visible marker** (`model: 'demo-fallback'`, `exports.demo_mode=true`, `exports.status='demo_preview'`).

---

## Action routes (frontend POSTs here)

### `POST /api/sessions/ingest`

Persist a captured voice session and create a `draft` note.

**Auth:** required.

**Request body:**
```ts
// The TTAI side is *conversational*: the agent (see docs/toughtongue-scenario.md)
// asks the user what to capture, where to send it, whether to add date / extract
// tasks, and confirms. When the scenario finishes, the client forwards whatever
// it has from session.complete to this route.
type TTAIStructuredFields = {
  note_content?: string;          // the thing the user actually wants saved
  destination_provider?: 'notion' | 'other';
  destination_name?: string | null;
  add_date?: boolean;
  extract_tasks?: boolean;
  confirmed?: boolean;            // true only if the user said the confirm phrase
};

type IngestBody =
  | { source: 'manual_paste'; transcript: string }
  | {
      source: 'toughtongue';
      sessionId: string;
      transcript?: string;              // full conversation as text, if the client has it
      structuredFields?: TTAIStructuredFields; // optional — agent may have filled these
      raw?: Record<string, unknown>;    // raw provider payload, for debug
    };
```

**Behavior:**
- `source='manual_paste'` always works (no TTAI dependency). Transcript is taken verbatim.
- `source='toughtongue'`:
  - If `TTAI_API_KEY` is set: server fetches the session from TTAI by `sessionId` (TODO(verify): exact endpoint — see `lib/ttai.ts`). Any `transcript`/`structuredFields`/`raw` the client supplied is merged with what the server fetched (server fetch wins on conflicts).
  - If `TTAI_API_KEY` is missing and `ENABLE_DEMO_FALLBACK=true`: returns a canned **conversational** transcript (multi-turn agent ↔ user dialogue), and persists with `raw = { demo: true, sessionId, structuredFields }`.
  - If `TTAI_API_KEY` is missing and demo off: `503 not_configured`.
- Server inserts `sessions` row (with `external_session_id=sessionId`, `transcript`, `raw` carrying `structuredFields` when present) and `notes` row with `status='draft'`.
- If `structuredFields` are absent, downstream processing extracts them from the transcript — this route does not parse the conversation.

**Response 200:**
```ts
{
  session: { id: string; transcript: string; source: 'toughtongue' | 'manual_paste' | 'webhook' };
  note: { id: string; status: 'draft' };
}
```

**Errors:** `401`, `400` (zod validation), `502` (TTAI), `503` (not configured), `500`.

---

### `POST /api/notes/[id]/process`

Run Claude over the linked session transcript and fill the note.

**Auth:** required. Note must belong to the authenticated user.

**Request body:**
```ts
{ regenerate?: boolean }   // defaults to false
```

**Behavior:**
- If `notes.status === 'processing'`: returns `409 conflict` (`{ details: { status: 'processing' } }`). Frontend must disable the Process button while a request is in flight.
- If `notes.status === 'processed'` and `regenerate !== true`: returns the existing processed note unchanged (no re-call to Claude).
- Otherwise: sets `status='processing'`, calls Claude with 30s timeout. On success: writes all fields and sets `status='processed'`, `processed_at=now()`, `model=<claude-model-id>`. On timeout/error: `status='error'`, `processing_error=<msg>`, returns `502` with `retryable: true`.

**Response 200:**
```ts
{ note: NoteFull }   // see "Direct Supabase reads" below for shape
```

**Errors:** `401`, `403`, `404`, `409`, `502`, `503`, `500`.

---

### `POST /api/notes/[id]/export`

Push processed note to a destination.

**Auth:** required. Note + destination must both belong to user.

**Request body:**
```ts
{ destinationId: string; mode?: 'create_new' | 'append' }
```

`mode` defaults to the destination's `default_export_mode`. `mode='append'`
combined with a `database` destination returns `400 bad_request`.

**Behavior:**
- Upserts the `exports` row keyed by `(note_id, provider)`. `export_mode` is
  persisted alongside the existing fields.
- Token priority: user's Notion OAuth token (`connected_accounts.notion`) →
  `NOTION_INTERNAL_TOKEN_OPTIONAL` → neither.
- Real path (`create_new` + page): `pages.create({ parent: { page_id } })` →
  `'exported'` with `external_url`/`external_id`.
- Real path (`create_new` + database): `pages.create({ parent: { database_id } })` →
  `'exported'`.
- Real path (`append` + page): `blocks.children.append({ block_id })` →
  `'exported'`, `external_url=null`, `external_id=<destination external_id>`.
- Demo path (only when no token *and* `ENABLE_DEMO_FALLBACK=true`):
  status → `'demo_preview'`, `demo_mode=true`, `payload=<constructed blocks>`,
  no Notion call. UI must render the payload as a preview, not as a real export.

**Response 200:**
```ts
{
  export: {
    id: string;
    status: 'exported' | 'demo_preview';
    demo_mode: boolean;
    external_url: string | null;
    external_id: string | null;
  };
}
```

**Errors:** `401`, `403`, `404`, `502`, `503`, `500`.

---

### `GET /api/destinations`

List destinations.

**Auth:** required.

**Response 200:**
```ts
{ destinations: Destination[] }   // ordered by is_default desc, name asc
```

Where `Destination` is:

```ts
type Destination = {
  id: string;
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
```

**Errors:** `401`, `500`.

### `POST /api/destinations`

Create a destination.

**Auth:** required.

**Request body:**
```ts
{
  provider: 'notion';
  name: string;
  destination_type: 'page' | 'database';
  external_id: string;
  is_default?: boolean;
  default_export_mode?: 'create_new' | 'append';
  connected_account_id?: string;   // UUID; must belong to the caller
  settings?: Record<string, unknown>;
}
```

`default_export_mode='append'` is rejected for `destination_type='database'`.

If `is_default=true`, other destinations for the same `(user, provider)` are flipped to `false` first (the schema has a partial unique index `destinations_one_default_per_provider`).

**Response 200:** `{ destination: Destination }`.

**Errors:** `401`, `400` (zod), `500`.

### `PATCH /api/destinations/[id]`

Update a destination.

**Auth:** required, ownership re-verified.

**Request body:** any subset of `{ name, settings, is_default, default_export_mode, connected_account_id }` (at least one). `connected_account_id` accepts `null` to clear.

If `is_default=true`, other destinations for the same `(user, provider)` are flipped to `false` first.

**Response 200:** `{ destination: Destination }`.

**Errors:** `401`, `403`, `404`, `400` (zod), `500`.

### `DELETE /api/destinations/[id]`

Remove a destination. `exports.destination_id` is set null (`on delete set null`), so prior export rows survive with their payload intact.

**Response 200:** `{ ok: true }`.

**Errors:** `401`, `403`, `404`, `500`.

---

### `GET /api/notion/search`

Power the destination picker.

**Auth:** required.

**Query string:** `?q=<query>&type=page|database` (both optional).

**Response 200:**
```ts
{
  results: Array<{
    id: string;
    type: 'page' | 'database';
    title: string;
    url: string;
    icon: string | null;
    demo?: boolean;        // present only in demo-mode canned results
  }>;
}
```

**Demo fallback:** when `NOTION_INTERNAL_TOKEN_OPTIONAL` is missing AND `ENABLE_DEMO_FALLBACK=true`, returns a small canned list with `demo:true` so the picker flow stays clickable in live demos. Token missing AND demo off → `503 not_configured`.

**Caveat (also surfaced in UI):** With the internal-token fallback, this only returns pages/databases that the user has explicitly **shared with the Notion integration**. If the picker is empty, instruct the user to (a) open the Notion page → "..." menu → "Add connections" → pick the integration, OR (b) use the "Paste ID" tab on the Add Destination form.

**Errors:** `401`, `502` (upstream Notion error), `503` (`not_configured`).

---

### `GET /api/me`

Probe endpoint for the frontend to discover who is signed in.

**Auth:** required (session cookie set by `/auth/callback`).

**Response 200:**
```ts
{
  user: { id: string; email: string };
  profile: { display_name: string | null; onboarded_at: string | null; plan: 'free' | 'pro' } | null;
}
```

- `profile` is normally populated (the `handle_new_user` trigger inserts a row on signup). It is `null` only if the trigger didn't run for some reason — frontend should treat `null` as "needs onboarding".

**Errors:**
- `401 unauthorized` — no session.
- `500 internal` — profile select failed (DB issue).

---

### `POST /api/ttai/webhook` *(scaffold)*

Returns `501 not_implemented` while `FEATURE_TTAI_WEBHOOK=false`. Do not call it.

---

## Direct Supabase reads (frontend)

These reads happen client-side via `@supabase/ssr`'s anon client. RLS enforces ownership — the frontend cannot read anyone else's rows.

> **Use the queries below exactly.** If a column isn't in these selects, it isn't available to the frontend (because either it doesn't exist or it's intentionally hidden).

### Notes list
```ts
const { data: notes } = await supabase
  .from('notes')
  .select(`
    id,
    title,
    summary,
    note_type,
    status,
    processed_at,
    created_at,
    updated_at,
    sessions ( source, duration_seconds, created_at ),
    exports ( id, status, demo_mode, external_url, provider, updated_at )
  `)
  .order('created_at', { ascending: false });
```

### Note detail
```ts
const { data: note } = await supabase
  .from('notes')
  .select(`
    id,
    title,
    summary,
    content_markdown,
    note_type,
    tasks,
    action_candidates,
    status,
    processing_error,
    model,
    processed_at,
    created_at,
    updated_at,
    sessions ( id, source, transcript, language, duration_seconds, created_at ),
    exports ( id, status, demo_mode, external_url, external_id, provider, error, updated_at )
  `)
  .eq('id', id)
  .single();
```

### Destinations
```ts
const { data: destinations } = await supabase
  .from('destinations')
  .select('id, provider, name, destination_type, external_id, is_default, default_export_mode, connected_account_id, settings, updated_at')
  .order('is_default', { ascending: false })
  .order('name', { ascending: true });
```

### Profile / onboarding gate
```ts
const { data: profile } = await supabase
  .from('profiles')
  .select('id, display_name, onboarded_at, plan')
  .eq('id', user.id)
  .single();
```

### Update profile (onboarding)
```ts
const { error } = await supabase
  .from('profiles')
  .update({ display_name, onboarded_at: new Date().toISOString() })
  .eq('id', user.id);
```

### Edit note before export (allowed columns)
```ts
const { error } = await supabase
  .from('notes')
  .update({
    title,
    content_markdown,
    tasks,
    // NOT: status, model, processed_at, processing_error — those are server-managed
  })
  .eq('id', noteId);
```

## Frontend state machine ↔ backend

| Frontend state | Trigger | Backend |
|---|---|---|
| `idle` | initial load | none |
| `recording` | user clicks Record | none — TTAI widget active |
| `conversing` | user is talking to the VoiceBridge agent inside the TTAI scenario | none — TTAI scenario active |
| `session_complete` | TTAI postMessage `session.complete` (or manual Done) | none — client holds `{ sessionId, transcript?, structuredFields?, raw? }` |
| `transcribing` | POST `/api/sessions/ingest` in flight | inserts session + note(draft) |
| `transcript_ready` | response 200 | `notes.status='draft'` |
| `processing` | POST `/api/notes/:id/process` in flight | `notes.status='processing'` |
| `processed_ready` | response 200 | `notes.status='processed'` |
| `exporting` | POST `/api/notes/:id/export` in flight | `exports.status='exporting'` |
| `exported` | response 200, real Notion | `exports.status='exported'` |
| `demo_preview` | response 200, demo mode | `exports.status='demo_preview'`, `demo_mode=true` |
| `error` | any 4xx/5xx | persisted error on relevant row |

## Manual paste fallback

`/app/record` must surface a collapsible "Paste transcript instead" affordance. It submits to `/api/sessions/ingest` with `{ source: 'manual_paste', transcript }`. This is the disaster fallback for live demos when TTAI or wifi fails — it must always work, regardless of which API keys are configured.
