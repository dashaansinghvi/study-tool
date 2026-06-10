@AGENTS.md

# VoiceBridge — agent instructions

Before writing code, read these:

- `docs/architecture.md` — system layout, boundaries, data model, state machine
- `docs/api-contracts.md` — every route signature + direct Supabase read shapes
- `docs/env.md` — env vars and demo-mode rules

## Rules that override default behavior

- **No secrets in frontend.** All external API calls (TTAI, Claude, Notion) happen in `app/api/*` route handlers via the `lib/{ttai,claude,notion}.ts` clients, each of which starts with `import 'server-only'`.
- **Demo mode is opt-in.** `ENABLE_DEMO_FALLBACK=false` by default. Without it, missing API keys produce `503 not_configured`, not fabricated success.
- **Notion `'exported'` status is only set on real Notion API success.** Demo-mode exports use `status='demo_preview'`, `demo_mode=true`.
- **Service-role bypass is not a substitute for ownership checks.** Every route handler authenticates the user and re-verifies that referenced rows belong to that user.
- **TTAI endpoint not verified.** `lib/ttai.ts` has a `TODO(verify)` — do not treat it as confirmed until tested against a real session.

## Build sequence

See `docs/architecture.md` for the phased plan. Commit directly to `main` during the hackathon. Every commit must keep the app buildable.
