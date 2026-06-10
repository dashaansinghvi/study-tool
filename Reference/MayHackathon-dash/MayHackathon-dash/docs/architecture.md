# VoiceBridge — Architecture

> **Audience:** anyone (human or AI) building the frontend or backend.
> Read this end-to-end before writing code. The contracts here are the source of truth — the implementation may lag behind, but specs do not.

## Product summary

VoiceBridge is a **voice-first** note assistant. The user talks to a conversational agent (VoiceBridge) inside a ToughTongueAI scenario. The agent asks what to capture, where to send it, whether to add date, whether to extract tasks, and confirms. Our backend then turns that conversation into a clean note and (after confirmation) exports it.

**Level-1 MVP flow** (the only flow we ship in 48 hours):

```
user opens /app/record
        ↓
ToughTongueAI scenario "VoiceBridge"
   AI: what would you like to capture today?
   user: <free-form voice content>
   AI: where should I send it? (Notion / other)
   user: Notion
   AI: which destination?  (or pick later in the app)
   AI: should I add today's date?
   AI: should I extract tasks?
   AI: confirm?
   user: confirm
        ↓
TTAI session.complete fires
        ↓
our backend POST /api/sessions/ingest
   source='toughtongue'
   sessionId, transcript, optional structuredFields, raw payload
        ↓
backend stores session + draft note
        ↓
Claude cleans / extracts tasks (process)
        ↓
user reviews note in /app/notes/[id]
        ↓
export to Notion (or demo_preview)
```

**Manual paste fallback** stays available as the disaster path for live demos when TTAI / wifi fails.

Out of scope for v1: Gmail, Calendar, Obsidian, Evernote, iCloud, Notion OAuth, webhook delivery, autonomous action execution, payments, long-term memory.

## Stack

- Next.js 16 (App Router) + TypeScript + Tailwind 4
- Supabase (auth, Postgres, RLS)
- ToughTongueAI (voice capture + transcription)
- Anthropic Claude (`claude-sonnet-4-6` default) for transcript processing
- Notion API for export
- Deployed on Vercel

## Component boundaries

```
┌─────────────────────────────────────────────────────────────────┐
│ Browser                                                         │
│   • TTAIRecorder component — voice-agent CONTAINER (not just a  │
│     dumb recorder). Embeds the ToughTongueAI "VoiceBridge"      │
│     scenario via iframe; the iframe src is configured through   │
│     NEXT_PUBLIC_TTAI_IFRAME_SRC (full embed URL from the TTAI   │
│     dashboard), with NEXT_PUBLIC_TTAI_SCENARIO_ID as a legacy   │
│     fallback. The agent does the asking. Listens defensively    │
│     for session.complete (postMessage, origin-checked against   │
│     the iframe src) and forwards { sessionId, transcript?,      │
│     structuredFields?, raw? } to /api/sessions/ingest with      │
│     source='toughtongue'. The TTAI API key is server-only —     │
│     never exposed to the iframe host.                           │
│   • Manual paste fallback (always available)                    │
│   • Supabase anon client → direct reads (RLS-scoped) for        │
│     notes list / detail / session transcript / export status    │
│   • Calls our /api/* for writes and external calls              │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│ Next.js App Router (Vercel)                                     │
│   app/(marketing)/*  → public landing + pricing                 │
│   app/(app)/app/*    → auth-gated UI                            │
│   app/api/*          → server-only route handlers               │
│   app/auth/callback  → Supabase magic-link exchange             │
│                                                                 │
│   lib/supabase/{client,server,admin}                            │
│   lib/{ttai,claude,notion,markdown-to-notion,errors}            │
│   ↑ all server-only libs use `import 'server-only'`             │
└─────────────────────────────────────────────────────────────────┘
            │                   │                  │
            ▼                   ▼                  ▼
      ┌──────────┐       ┌──────────┐       ┌──────────┐
      │ Supabase │       │ Anthropic│       │  Notion  │
      │ +TTAI API│       │  Claude  │       │   API    │
      └──────────┘       └──────────┘       └──────────┘
```

**Rules:**

1. **No secrets in frontend.** Only `NEXT_PUBLIC_*` vars + Supabase anon key reach the browser.
2. **All external API calls (TTAI, Claude, Notion) happen server-side** inside `lib/*` files that begin with `import 'server-only'`. Importing them from a client component fails the build.
3. **Service-role bypass is not a substitute for ownership checks.** Every route handler authenticates the Supabase session, derives `user_id` from it, and re-verifies that the referenced row belongs to that user before mutating.
4. **Demo mode is opt-in.** `ENABLE_DEMO_FALLBACK=true` is required for any service to fabricate output when its API key is missing. Default is `false` (return `503 not_configured`).

## Data model

Six tables under `public.*`. RLS enabled on all.

### `profiles`
| col | type | notes |
|---|---|---|
| `id` | uuid PK | references `auth.users(id) on delete cascade` |
| `display_name` | text null | set during onboarding |
| `onboarded_at` | timestamptz null | null = needs onboarding |
| `plan` | text default `'free'` | `'free' \| 'pro'` (monetization tease) |
| `created_at` | timestamptz default now() | |

Auto-created on signup via `handle_new_user` trigger (`security definer set search_path = public`).

### `sessions` — raw capture
| col | type | notes |
|---|---|---|
| `id` | uuid PK | |
| `user_id` | uuid not null | cascade on user delete |
| `source` | text not null | check `'toughtongue' \| 'manual_paste' \| 'webhook'` |
| `external_session_id` | text null | TTAI session id |
| `scenario_id` | text null | |
| `transcript` | text not null | |
| `language` | text null | |
| `transcript_confidence` | numeric null | |
| `duration_seconds` | int null | |
| `raw` | jsonb null | full TTAI payload (debug only) |
| `created_at` | timestamptz default now() | |

Index `(user_id, created_at desc)`.

### `notes` — user-facing
| col | type | notes |
|---|---|---|
| `id` | uuid PK | |
| `user_id` | uuid not null | |
| `session_id` | uuid not null **unique** | one note per session |
| `title` | text not null default `'Untitled note'` | |
| `summary` | text not null default `''` | |
| `content_markdown` | text not null default `''` | |
| `note_type` | text not null default `'other'` | check `'idea' \| 'task' \| 'journal' \| 'meeting' \| 'other'` |
| `tasks` | jsonb default `'[]'` | `[{id, text, done, due_date?, priority?}]` |
| `action_candidates` | jsonb default `'[]'` | `[{type, label, payload}]` — inert Level-2 hook |
| `status` | text not null default `'draft'` | check `'draft' \| 'processing' \| 'processed' \| 'error'` |
| `processing_error` | text null | |
| `model` | text null | which Claude model produced this |
| `processed_at` | timestamptz null | |
| `created_at` | timestamptz default now() | |
| `updated_at` | timestamptz default now() | trigger keeps fresh |

Re-processing **updates this row in place**. No version history (Level-2 may add `note_versions`).

### `destinations`
| col | type | notes |
|---|---|---|
| `id` | uuid PK | |
| `user_id` | uuid not null | |
| `provider` | text not null default `'notion'` | |
| `name` | text not null | user-given label |
| `destination_type` | text not null default `'page'` | check `'page' \| 'database'` |
| `external_id` | text not null | Notion page or database id |
| `is_default` | boolean default false | |
| `settings` | jsonb default `'{}'` | |
| `created_at` / `updated_at` | timestamptz | |

Indexes: `(user_id, provider)`, `(user_id, is_default)`.
**Partial unique index:** `(user_id, provider) where is_default = true` — one default per provider per user.

### `exports`
| col | type | notes |
|---|---|---|
| `id` | uuid PK | |
| `user_id` | uuid not null | |
| `note_id` | uuid not null | |
| `destination_id` | uuid null | `on delete set null` |
| `provider` | text not null default `'notion'` | |
| `status` | text not null default `'pending'` | check `'pending' \| 'exporting' \| 'exported' \| 'demo_preview' \| 'error'` |
| `demo_mode` | boolean default false | true when the export was simulated |
| `external_url` | text null | the Notion page URL — what we show user |
| `external_id` | text null | |
| `payload` | jsonb null | constructed body (for retry/preview) |
| `error` | text null | |
| `created_at` / `updated_at` | timestamptz | |

Unique `(note_id, provider)` — one row per note per provider.

### `integrations` (lean, OAuth deferred)
| col | type | notes |
|---|---|---|
| `id` | uuid PK | |
| `user_id` | uuid not null | |
| `provider` | text not null | check `'notion'` for now |
| `access_token_encrypted` | text null | OAuth path (post-hackathon) |
| `workspace_id` | text null | |
| `workspace_name` | text null | |
| `status` | text default `'active'` | |
| `created_at` / `updated_at` | timestamptz | |

For hackathon, this table mostly stays empty — destinations use the internal-token fallback.

### RLS shape (applied to sessions/notes/exports/destinations/integrations)
```sql
create policy "owner read"   on <t> for select using (user_id = auth.uid());
create policy "owner write"  on <t> for insert with check (user_id = auth.uid());
create policy "owner update" on <t> for update using (user_id = auth.uid());
create policy "owner delete" on <t> for delete using (user_id = auth.uid());
```
`profiles` uses `id = auth.uid()` instead of `user_id`.

## Frontend state machine

The Record page drives this state machine. **Voice path is conversational**: the user speaks with the VoiceBridge agent inside the TTAI scenario; the agent (not our UI) asks the structured questions, then fires `session.complete` with the structured fields it collected.

```
idle
  └─ user picks "Talk to VoiceBridge" (or "Paste transcript")
      → conversing                       (TTAI scenario is asking questions)
          └─ TTAI fires session.complete with
                { sessionId, transcript, structuredFields?, raw? }
              → session_complete
                  └─ client POST /api/sessions/ingest
                        { source: 'toughtongue', sessionId,
                          transcript?, structuredFields?, raw? }
                      → transcribing
                          └─ response 200
                              → transcript_ready    (notes.status='draft')
                                  └─ client POST /api/notes/:id/process
                                      → processing  (notes.status='processing')
                                          └─ response 200
                                              → processed_ready  (notes.status='processed')
                                                  └─ user picks destination, clicks Export
                                                      → exporting  (exports.status='exporting')
                                                          └─ response 200
                                                              → exported  (exports.status='exported' OR 'demo_preview')
                          any error → error
```

`structuredFields` is what the agent collected during the conversation. Backend stores it on the session (in `raw`) when present; if absent, the backend (or a later Claude pass) extracts the same fields from `transcript`. **The agent never claims it saved anything itself** — saving happens here, after `session.complete`.

Demo-mode honesty rule: `exports.status='exported'` is **only ever set on real Notion API success**. Demo-mode exports use `status='demo_preview'` and `demo_mode=true`. UI must distinguish the two states.

## File layout

```
app/
├── (marketing)/
│   ├── page.tsx                    landing page (public)
│   └── pricing/page.tsx            monetization tease
├── (app)/
│   └── app/
│       ├── layout.tsx              auth + onboarded_at gate
│       ├── onboarding/page.tsx     2-step welcome
│       ├── record/page.tsx         voice-first: TTAIRecorder + manual paste fallback
│       └── notes/
│           ├── page.tsx            list (direct Supabase read)
│           └── [id]/page.tsx       review + export
├── auth/callback/route.ts          Supabase magic-link exchange
└── api/
    ├── me/route.ts                 GET — auth/profile probe
    ├── sessions/ingest/route.ts    POST — create session + draft note
    ├── notes/[id]/process/route.ts POST — run Claude
    ├── notes/[id]/export/route.ts  POST — push to Notion (or demo_preview)
    ├── destinations/route.ts       GET, POST
    ├── destinations/[id]/route.ts  PATCH, DELETE
    ├── notion/search/route.ts      GET — picker support
    └── ttai/webhook/route.ts       POST — scaffold (501 unless flag)

lib/
├── supabase/{client,server,admin}.ts
├── errors.ts                       ApiError + ServiceError
├── ttai.ts          server-only
├── claude.ts        server-only
├── notion.ts        server-only
└── markdown-to-notion.ts           custom lightweight converter

components/
├── TTAIRecorder.tsx                voice-agent container (iframe + postMessage)
├── DestinationsManager.tsx
└── NoteActions.tsx

supabase/migrations/0001_init.sql   all 6 tables, RLS, trigger
scripts/smoke-manual-flow.mjs       manual happy-path verification
docs/
├── architecture.md
├── api-contracts.md
├── env.md
├── setup.md
└── toughtongue-scenario.md         VoiceBridge scenario prompt for TTAI
```

## Phased build sequence

| Phase | What | Visible? |
|---|---|---|
| 0 | scaffold + docs + env + placeholders | repo bootstrapped |
| 1 | Supabase schema + auth + /api/me | sign-in works |
| 1.5 | landing + /app/record manual paste + /app/notes/[id] placeholder | demoable shell |
| 2 | manual-paste backend (ingest → process → export, demo_preview when Notion missing) | end-to-end with manual transcript |
| 3 | destinations CRUD + Notion search | can pick where to export |
| 4 | Voice-first pivot: TTAIRecorder shell + conversational scenario (`docs/toughtongue-scenario.md`) + ingest accepts `{sessionId,transcript,structuredFields,raw}`. Real TTAI fetch still TODO(verify). | voice-agent shell working with demo fallback |
| 5 | real Notion export hardening | polished export |
| 6 | Vercel deploy | live demo URL |
| 7 | demo prep, seed data, backup recording | judge-ready |

See `docs/setup.md` for environment bootstrap and `docs/api-contracts.md` for route signatures.
