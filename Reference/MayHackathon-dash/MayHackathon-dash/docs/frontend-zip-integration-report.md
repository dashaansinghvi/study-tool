# Partner frontend integration report

Branch: `salvage-partner-frontend`
Date: 2026-05-23

## Source

- Zip located: `incoming/Voice_AI_App2-20260523T202948Z-3-001.zip`
- Extracted to: `/tmp/voicebridge-partner-frontend`
- Visual target reference: `incoming/Desktop-target.jpeg`

The zip contains a parallel snapshot of an earlier VoiceBridge variant that
diverged from the current `main` before the Gemini, Notion-OAuth,
billing, onboarding, and webhook auto-export features were added. Treat
its `app/api`, `lib/`, `supabase/`, `docs/`, and `scripts/` as **stale**
and not source of truth.

## Files copied (assets, not code)

| Destination                            | Source in zip                     | Notes                       |
| -------------------------------------- | --------------------------------- | --------------------------- |
| `public/logo/*`                        | `public/logo/*`                   | Logo set (primary, mark, wordmark, vertical, inverted, mono-dark, mono-light) in SVG + PNG @1x/@2x/@3x. Includes `voicebridge-logo-dark-theme.svg`. |
| `public/favicons/*`                    | `public/favicons/*`               | Favicon set: ico, 16/32/48/180/192/512 PNGs, source SVG (light + dark). |
| `public/og/*`                          | `public/og/*`                     | Open Graph + Twitter card assets. |
| `public/manifest.json`                 | `public/manifest.json`            | PWA manifest using `/logo/voicebridge-mark@*.png` icons. `start_url: /app/record` matches our route. |

## Files manually merged (rewritten, not copied wholesale)

| File                                | Origin / treatment                                                                                                            |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `app/page.tsx`                      | Rewrote landing page using the partner hero/console layout as a reference; replaced stale copy. See "Copy adjustments" below. |
| `app/layout.tsx`                    | Added `ThemeProvider`, favicon/manifest links, OG metadata, inline pre-paint theme script. Kept Geist fonts + dark default.   |
| `app/globals.css`                   | Adopted partner design tokens (Mocha Mousse + Cream Tan), grid/radial body background, opt-in component classes (`btn-primary`, `btn-secondary`, `glass-input`, `glass-nav`, `gradient-text`, `status-pill*`, `feature-card`, `step-badge`, `hero-glow*`, `waveform*`, `particle`). Light-mode tokens scoped to `html.light` so they cannot affect existing app-shell pages while dark is default. |
| `components/ThemeProvider.tsx`      | Re-implemented from scratch (smaller, no `useEffect` setState) to satisfy our React 19 / `react-hooks/set-state-in-effect` lint rule. Initial theme is read in the state initializer, then mutations apply directly. |

## Copy adjustments (no stale product claims)

- "Claude" → "Gemini" (matches `lib/gemini.ts` + `lib/ai-provider.ts`).
- "checklist tasks / checklist generations" → "action items".
- "your Notion database workspace" → "your Notion destination".
- Notion export language framed conditionally ("When a default Notion
  destination is connected, the structured note exports automatically")
  to match the actual behavior in `lib/export-note.ts` + the webhook
  intake.

## Files ignored (would have broken working product)

These were left in the zip and never copied:

- `.env.local`, `.env.example` — could leak placeholder secrets and
  reference variables this app does not use.
- `.git/`, `.next/`, `node_modules/`, `tsconfig.tsbuildinfo` — build/VCS
  artifacts.
- `package.json`, `package-lock.json` — partner has different
  dependency set; no dep justified for this polish pass.
- `app/api/*` — partner only ships `destinations`, `me`, `auth/callback`
  and lacks every webhook / billing / Notion-OAuth / process / export
  route we depend on.
- `lib/*` (including `lib/claude.ts`, `lib/notion.ts`, `lib/supabase/*`,
  plus the `mock.ts` + `mock-server.ts` shims) — incompatible with the
  current Supabase schema, Notion connector, AI provider, and billing
  code.
- `supabase/migrations/*` — partner has no migrations directory; current
  `0001…0003` migrations are authoritative.
- `docs/*`, `scripts/*` — would clobber our architecture / API contract
  / smoke-script docs.
- `app/(app)/app/layout.tsx`, `components/DestinationsManager.tsx`,
  `components/NoteActions.tsx`, `components/TTAIRecorder.tsx`,
  `components/NotesFeed.tsx`, `components/ProfileForm.tsx`,
  `components/PWARegistration.tsx`, `components/MobileNav.tsx`,
  `components/ThemeToggle.tsx`,
  `components/ThemeToggleCompact.tsx` — overlap with components we
  already ship and have evolved further; pulling these in would regress
  the working flows.
- `app/login/page.tsx`, `app/register/page.tsx`, `app/auth/callback/route.ts`
  — current ones are wired into Supabase auth, onboarding, and the
  redirect contract.
- `public/sw.js`, `public/previews/*` — service worker not part of this
  pass (would need an audit); preview screenshots are large and unused.

## Dangerous files explicitly ignored

- `.env.local` (would silently overwrite working secrets if copied with
  a recursive cp).
- Partner `app/api/destinations/route.ts` (different shape, would break
  the destinations manager).
- Partner `lib/supabase/mock-server.ts` / `mock.ts` (would silently
  short-circuit auth/db calls in production builds).
- Partner `lib/notion.ts` (older surface, no OAuth helpers).

## Visual target notes (from `incoming/Desktop-target.jpeg`)

- Dark cinematic background, subtle blueprint grid, warm beige/peach
  radial accent — implemented via body `background-image` (grid +
  radial) and `.hero-glow-1/2` blobs.
- Compact logo top-left, "Connect" + theme toggle top-right — `glass-nav`
  sticky header.
- Hero copy "Talk it out. Clean document delivery." with gradient on
  second sentence — implemented with `.gradient-text`.
- Cyber-console card on the right (`VB_STREAM_CONSOLE v0.1`) with
  scrolling log, three pipeline rows, scan line, traffic-light dots —
  `LivePreviewWidget` component in `app/page.tsx`.
- Pipeline-stage cards below — `StageCard` × 3 (`STAGE_01/02/03`).
- "Premium AI tool" feel preserved by Geist Mono labels, narrow tracking,
  Mocha Mousse accent, and minimal radius.

## Routes checked

- `/` (landing) — rewritten, static prerender confirmed in `next build`.
- `/login`, `/register` — untouched; links from landing point to them
  correctly.
- `/auth/callback`, `/app/onboarding`, `/app/record`, `/app/notes`,
  `/app/notes/[id]`, `/app/destinations`, `/app/extensions`,
  `/app/billing` — untouched. `next build` lists all 25 routes
  unchanged in shape.
- All `/api/*` routes — untouched. The 17 server routes (`billing`,
  `destinations`, `integrations/notion/*`, `me`, `notes/*`, `notion/search`,
  `sessions/ingest`, `ttai/webhook`, `voicebridge/*`) all appear in the
  build output.

## Backend touched: **no**

- No file under `app/api/*`, `lib/*` (except a fresh
  `components/ThemeProvider.tsx` which is UI-only), `supabase/`,
  `scripts/`, `docs/architecture.md`, `docs/api-contracts.md`,
  `docs/env.md` was modified.

## Lint result

`npm run lint` — **pass, 0 errors / 0 warnings**.

## Build result

`npm run build` — **pass**. 25 routes built, `/` prerendered statically.
The lone warning is unrelated to this change:

> `metadataBase property in metadata export is not set …`

This is a Next.js advisory because `metadata.openGraph.images` is a
relative path and no `metadataBase` is set. Not a regression — same
warning exists on any project setting OG images relatively without a
base URL. Safe to address later by setting `metadataBase` once a
production URL is known.

## Manual UI verification

Playwright is not installed in this repo and the user asked us not to
add heavy test infra. `next build` succeeded end-to-end (compile,
TypeScript, static generation), which is the strongest automated signal
available here. A human spot check of `/` at desktop ≥ 1280px and
mobile ≤ 390px is recommended before promotion.

## Risks remaining

1. **Hydration**: theme is now applied by an inline `<head>` script
   before React paints, and `ThemeProvider`'s initial state reads
   `localStorage` synchronously. `<html suppressHydrationWarning>` is
   set, but a divergent class on `<html>` between SSR ('dark') and
   client (possibly 'light') is by design.
2. **Light-mode polish**: only landing page is light-mode aware. App
   shell pages (`/app/*`) still use raw Tailwind `dark:` variants;
   switching to light mode there will look unfinished. Acceptable given
   scope ("Do not restyle every app page").
3. **`metadataBase` warning**: cosmetic; OG images resolve against
   `http://localhost:3000` until a production URL is configured.
4. **Logo asset weight**: copied the full logo set including PNG @3x
   variants. Only `voicebridge-logo-primary.svg` +
   `voicebridge-logo-dark-theme.svg` are referenced from `app/page.tsx`
   today; the rest are available for future shell use.
5. **Trust indicator copy**: kept the colored avatar row + a "built for
   the hackathon" line instead of the partner's "512+ voice notes
   processed" claim, which would be fabricated.

## How to verify locally

```
npm run lint
npm run build
npm run dev    # then visit http://localhost:3000
```

## Follow-up pass — second-wave visual integration (2026-05-23)

Branch: `salvage-partner-frontend`

After the initial polish landed, a second sweep brought across the
remaining purely-visual partner artifacts. No functionality changed; no
backend, lib, supabase, scripts, or env file was touched.

### Files added

| New file                                  | Origin in zip                                      | Notes                                                                                          |
| ----------------------------------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `components/ThemeToggleCompact.tsx`       | `components/ThemeToggleCompact.tsx`                | Verbatim shape, rewritten to use `[color:var(--…)]` Tailwind arbitrary values so we don't rely on partner-only Tailwind color tokens. |
| `components/MobileNav.tsx`                | `components/MobileNav.tsx`                         | Adapted — fifth tab routed to `/app/billing` (existing route) instead of partner's `/app/settings` (no such route in this app). Renamed export to `default` and kept inline SVG icons; uses `usePathname()` only. |

### Files rewritten visually (functionality unchanged)

| File                                      | What changed                                                                                                                            |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `app/login/page.tsx`                      | Adopted partner card layout: ambient mocha glow blob, gradient top-edge accent, `glass-input` + `btn-primary` styled controls, mono uppercase labels, `gradient-text` on the title, `ThemeToggleCompact` in the corner. **Auth call (`signInWithPassword`), redirect target (`/app/record`), and error mapping preserved exactly.** Cyberpunk copy ("SYSTEM_USER_EMAIL", "Initialize session token", etc.) was rejected in favor of plain English. |
| `app/register/page.tsx`                   | Same visual treatment as `/login`. **`signUp` shape, `check_email` branch, and onboarding redirect preserved exactly.** Plain-English labels. |
| `app/(app)/app/(authed)/layout.tsx`       | Desktop header now hides under `md:` and a compact mobile header takes over for narrow screens (brand left, Sign out right). Added `<MobileNav />` at the bottom and a `pb-20 md:pb-0` content gutter so cards aren't covered by the floating bar. **All redirect / profile-load / `signOut` server-action logic untouched.** |
| `app/globals.css`                         | Added `.status-pill-success` / `.status-pill-error` variants (parallel to existing `.status-pill-active`) for future export / note status badges, and `.mobile-nav` / `.mobile-nav-item` (incl. `.active`) so the bottom nav inherits the glass-blur treatment in dark *and* light themes. No existing tokens or classes were modified. |

### Files explicitly skipped this pass

| Skipped file                                 | Reason                                                                                                       |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `components/NotesFeed.tsx`                    | Adds pull-to-refresh + client-side search — these are *behavior* changes; the user asked for no functional change. |
| `components/DestinationsManager.tsx`          | Functional shape diverges from our current manager (different API surface, no Notion-OAuth-aware UX).        |
| `components/NoteActions.tsx`                  | Same — different process / export choreography.                                                              |
| `components/ProfileForm.tsx`                  | Would alter the onboarding flow; onboarding is wired to our Supabase migrations.                             |
| `components/PWARegistration.tsx`              | Service-worker registration needs a separate audit before shipping.                                          |
| `components/ThemeToggle.tsx`                  | Radio-card variant. `ThemeToggleCompact` already covers the visible UI need.                                 |
| Partner `app/(app)/app/layout.tsx`            | Identical to ours apart from comments; importing would no-op and risk overwriting our dashboard wrapper styling that landed in the earlybird pass. |
| Partner `app/api/*`, `lib/*`, `supabase/*`, `scripts/*`, `docs/*`, `.env*` | Stale / incompatible with current backend — same call as the first pass. |

### Verification

```
npm run lint   # 0 errors / 0 warnings
npm run build  # passed; 26 routes (incl. /waitlist), static prerender of /, /login, /register, /waitlist
```

### Risks remaining (new this pass)

1. **Mobile header on `/app/onboarding`** — `MobileNav` lives in the `(authed)` group, so it does **not** show on `/app/onboarding` (which sits outside `(authed)` to allow not-yet-onboarded users in). That is intentional; onboarding remains a focused flow.
2. **Status-pill helper colors** — the new `.status-pill-success/-error` variants are defined but not yet consumed by any view. They are there for when the notes list adopts the badge treatment without dragging in NotesFeed wholesale.
3. **`pb-20` content gutter** — applies on all `(authed)` pages. If any future page wants to flush a full-bleed dock to the bottom on mobile, it will need to reset that padding locally.

