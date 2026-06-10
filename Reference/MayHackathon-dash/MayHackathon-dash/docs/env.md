# VoiceBridge — Environment Variables

Copy `.env.example` to `.env.local` and fill in the values below. **Never commit `.env.local`.**

| Var | Scope | Required | Source | Behavior when missing |
|---|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | client + server | **yes** | Supabase dashboard → Settings → API | App will not boot |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | client + server | **yes** | same | App will not boot |
| `SUPABASE_SERVICE_ROLE_KEY` | server only | **yes** | same | All `/api/*` routes return 500 |
| `AI_PROVIDER` | server only | recommended | — | unset → auto-pick by which key is set, else demo if `ENABLE_DEMO_FALLBACK=true`, else 503. Allowed values: `anthropic`, `gemini`, `demo`. |
| `ANTHROPIC_API_KEY` | server only | required when `AI_PROVIDER=anthropic` | console.anthropic.com | `/api/notes/[id]/process` returns 503 `not_configured` (or demo-fallback if `ENABLE_DEMO_FALLBACK=true`) |
| `CLAUDE_MODEL` | server only | optional | — | defaults to `claude-sonnet-4-6` |
| `GEMINI_API_KEY` | server only | required when `AI_PROVIDER=gemini` | aistudio.google.com → Get API key | `/api/notes/[id]/process` returns 503 `not_configured` (or demo-fallback if `ENABLE_DEMO_FALLBACK=true`) |
| `GEMINI_MODEL` | server only | optional | — | defaults to `gemini-2.5-flash` |
| `TTAI_API_KEY` | server only | recommended | ToughTongueAI dashboard | `/api/sessions/ingest` with `source='toughtongue'` returns 503; `source='manual_paste'` still works |
| `TTAI_BASE_URL` | server only | optional | — | defaults to `https://app.toughtongueai.com/api` (verify endpoint shape — see `lib/ttai.ts` TODO) |
| `NEXT_PUBLIC_TTAI_SCENARIO_ID` | client | recommended | TTAI scenario settings | `TTAIRecorder` renders a "Scenario not configured — use manual paste" message |
| `NOTION_CLIENT_ID` | server only | recommended | notion.so/my-integrations (Public connection) | `/api/integrations/notion/start` redirects back to `/app/extensions?notion=not_configured` |
| `NOTION_CLIENT_SECRET` | server only | recommended | same | OAuth callback returns clear error; no row inserted |
| `NOTION_REDIRECT_URI` | server only | recommended | same | OAuth start uses this; must match the value registered on the Notion connection exactly |
| `INTEGRATION_ENCRYPTION_KEY` | server only | **required when OAuth is wired** | `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` | OAuth callback fails clearly; tokens never written in plaintext |
| `NOTION_INTERNAL_TOKEN_OPTIONAL` | server only | optional | notion.so/my-integrations (Internal integration) | Fallback only — used when a user has not connected via OAuth. With this also missing, `/api/notes/[id]/export` returns 503 (or `demo_preview` if `ENABLE_DEMO_FALLBACK=true`). |
| `NOTION_API_VERSION` | server only | optional | — | defaults to `2022-06-28` |
| `ENABLE_DEMO_FALLBACK` | server only | optional | — | defaults to `false`. When `true`, missing keys produce labeled demo output (`model='demo-fallback'`, `exports.demo_mode=true`) |
| `FEATURE_TTAI_WEBHOOK` | server only | optional | — | defaults to `false`. Webhook route is scaffold-only. |
| `BILLING_ENFORCEMENT` | server only | **safety flag** | — | `"on"` to actually block runs once the free trial is used. Anything else → usage tracked but never enforced. Defaults to off. |
| `VOICEBRIDGE_PRO_MONTHLY_PRICE_USD` | server only | optional | — | defaults to `12`. Public Pro subscription price shown in /app/billing and the landing page pricing section. |
| `VOICEBRIDGE_PRO_FAIR_USE_MINUTES` | server only | optional | — | defaults to `200`. Pro fair-use allowance per calendar month, shown on /app/billing and /app/record. |
| `FREE_TRIAL_SECONDS` | server only | optional | — | defaults to `120` (2 minutes). Lifetime per account. |
| `PRICE_CENTS_PER_MINUTE` | server only | optional / **internal** | — | defaults to `38`. Legacy per-minute rate retained for `scripts/report-stripe-usage.mjs` analytics. **Not surfaced in customer UI** — do not reintroduce on public surfaces. |
| `NEW_ACCOUNT_PAID_MINUTE_CAP` | server only | optional | — | defaults to `30`. Per-month cap until the user's first successful invoice. |
| `APP_TIMEZONE` | server only | optional | — | defaults to `America/Costa_Rica`. Used to bucket usage_events into `usage_month`. |
| `STRIPE_SECRET_KEY` | server only | required when `BILLING_ENFORCEMENT=on` | dashboard.stripe.com → Developers → API keys | `/api/billing/checkout` and `/api/billing/webhook` return 503 `not_configured`. |
| `STRIPE_PAYG_PRICE_ID` | server only | required when `BILLING_ENFORCEMENT=on` | dashboard.stripe.com → Products → recurring price | Checkout disabled. Env name is legacy; the value should point at the current VoiceBridge Pro recurring price. |
| `STRIPE_WEBHOOK_SECRET` | server only | required when `BILLING_ENFORCEMENT=on` | dashboard.stripe.com → Developers → Webhooks → signing secret | Webhook route returns 503. |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | client + server | optional | dashboard.stripe.com → Developers → API keys | Not used today (Checkout returns the hosted URL); reserved for future inline payment elements. |

## Vercel

When deploying, add these to Vercel's Environment Variables panel under both `Production` and `Preview`. `NEXT_PUBLIC_*` vars are exposed to the browser bundle — never put a secret in one.

## Demo-mode contract (review before flipping it on)

If you set `ENABLE_DEMO_FALLBACK=true`:
- `/api/sessions/ingest` with `source='toughtongue'` and no `TTAI_API_KEY` returns a labeled canned transcript and persists `sessions.raw = { demo: true, sessionId }`. (`source='manual_paste'` works regardless of any keys.)
- `/api/notes/[id]/process` with no provider key (or `AI_PROVIDER=demo`) returns a deterministic fabricated note. `notes.model = 'demo-fallback'`, and `notes.summary` starts with `[demo fallback]` so the UI shows the source of truth.
- `/api/notes/[id]/export` with no `NOTION_INTERNAL_TOKEN_OPTIONAL` skips the Notion call. `exports.status = 'demo_preview'`, `exports.demo_mode = true`, `exports.external_url = null`, and `exports.payload` holds the constructed Notion block payload for inspection. **UI must render this as a preview, not as a real export.**

Demo-mode outputs are intentionally identifiable so we never claim success we didn't earn.

### Phase 3 verification (full demo path)

With `ENABLE_DEMO_FALLBACK=true` and all three API keys empty, the end-to-end manual flow works without SQL workarounds:
1. Sign in, finish onboarding.
2. `/app/destinations` → **Search Notion** returns 2–3 canned demo destinations, or paste any UUID via the **Paste ID** tab. Tick **Set as default**.
3. `/app/record` → paste any transcript → submit. You're redirected to `/app/notes/<id>` with a draft note.
4. Click **Process note**. The note populates with `model='demo-fallback'` and a `[demo fallback]` summary.
5. Pick your destination from the dropdown (the default is preselected) → **Export preview**. The export row is written with `status='demo_preview'`, `demo_mode=true`, and the full Notion payload stored in `payload` for inspection. No real Notion page is created.
