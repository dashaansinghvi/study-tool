# Earlybird booster — waitlist frontend integration report

Branch: `salvage-partner-frontend`
Date: 2026-05-23

## Source

- Zip: `incoming/earlybird-booster-main.zip`
- Extracted to: `/tmp/earlybird-booster-main`

The zip is a separate, **TanStack Start + Vite + bun + Tailwind v4**
marketing-only project. It targets the same product (VoiceBridge) but
is wired around a Tally waitlist form and uses dependencies the working
app does not ship (TanStack Router, `motion/react`, `lucide-react`,
shadcn/ui primitives, `tw-animate-css`). It was treated as **reference
material only** — no architecture, router, dependency, config, or
package files were imported.

## Inventory

| Earlybird path                               | Purpose                                                         | Decision           |
| -------------------------------------------- | --------------------------------------------------------------- | ------------------ |
| `src/routes/index.tsx`                       | Section ordering + page-level metadata                          | Adopted (ordering) |
| `src/components/sections/hero.tsx`           | Rotating word headline, "private beta" pill, dual CTA           | Adopted (copy + structure, dropped floating-logo parallax which depends on `motion/react`) |
| `src/components/sections/problem.tsx`        | "Your best thinking is stuck in voice memos." copy              | Adopted            |
| `src/components/sections/what-is.tsx`        | Two-column "Tap once. Talk." with listening-ring mock           | Adopted (custom CSS keyframes inline) |
| `src/components/sections/note-first.tsx`     | Four note-type cards (idea / journal / research / meeting)      | Adopted (copy and grid) |
| `src/components/sections/how-it-works.tsx`   | Three-step pipeline                                             | Adopted (rewritten step 02 to reference Gemini + dropped `lucide-react` icons) |
| `src/components/sections/why-different.tsx`  | Four-row highlight list                                         | Adopted (one tag renamed `intent router` → `gemini`) |
| `src/components/sections/coming-soon.tsx`    | Three cards for upcoming integrations                           | Adopted (links replaced — no Tally outbound; cards are non-interactive "coming soon" tiles) |
| `src/components/sections/who-for.tsx`        | Six relatable situations                                        | Adopted verbatim   |
| `src/components/sections/faq.tsx`            | FAQ accordion                                                   | Adopted (rebuilt with native `<details>`; rewrote AI + pricing + integration answers for product truth) |
| `src/components/sections/final-cta.tsx`      | Closing pitch + sketch divider                                  | Adopted            |
| `src/components/sections/footer.tsx`         | Footer wordmark + nav                                           | Adopted (links re-pointed to `/`, `/login`, `/register`) |
| `src/components/waitlist-button.tsx`         | Tally-linked CTA                                                | Replaced — points to `/register` instead of outbound Tally URL |
| `src/components/brand-logos.tsx`             | Inline SVG brand logos                                          | **Skipped** (would balloon bundle for marketing chrome we don't need) |
| `src/components/ui/*`                        | shadcn/ui primitives                                            | **Skipped** (would pull Radix + shadcn deps) |
| `src/styles.css`                             | Full Tailwind v4 theme block + Fraunces / JetBrains Mono fonts  | Cherry-picked: tokens (`cream`, `linen`, `espresso`, `mocha`) inlined as CSS variables on `.waitlist-shell`, scoped to the route only. No global theme change. No new font imports. |
| `package.json`, `vite.config.ts`, `wrangler.jsonc`, `routeTree.gen.ts`, `router.tsx`, `server.ts`, `start.ts` | Build / router / runtime | **Skipped** entirely (incompatible with our Next.js App Router) |

## What changed in this repo

| File                                  | Change                                                                                                                                        |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/waitlist/page.tsx` *(new)*       | Self-contained client component. Reuses earlybird hero / problem / what-is / note-first / how-it-works / why-different / coming-soon / who-for / FAQ / final-CTA / footer sections. Scoped cream / espresso / mocha tokens via a `.waitlist-shell` block so it never leaks into other routes. Replaces the rotating "filed/sorted/captured/in Notion" word as a tiny client island. |
| `app/(app)/app/layout.tsx`            | Added `bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100` to the top-level `/app/*` wrapper so authenticated dashboards no longer fall through to the near-black body background between cards. Pure visual fix; no auth, redirect, or data logic touched. |
| `docs/earlybird-integration-report.md` *(new)* | This document. |

Backend / data layer files explicitly **not touched**:

- `app/api/**`
- `lib/supabase/**`, `lib/gemini.ts`, `lib/ai-provider.ts`, `lib/notion.ts`, `lib/process-note.ts`, `lib/export-note.ts`
- `supabase/migrations/**`
- `scripts/**`
- `.env*`
- `app/page.tsx` (the existing dark landing page is preserved as the main `/` route)

## Copy adjustments (product truth)

Pulled from CLAUDE.md product rules and existing dashboard copy:

| Earlybird claim                                                  | Replaced with                                                                                                |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| "AI reads what kind of note it is. The intent router…"           | "Gemini structures the thought. Title, summary, key points, and any tasks found. The date is set automatically." |
| "Map your databases once. The intent router gets your filing right 90%+ of the time…" | "Gemini does the structure work. Transcripts become titles, summaries, key points, and any tasks found. You confirm the destination once." |
| FAQ: "Pricing isn't locked yet…"                                  | (Historical — superseded by VoiceBridge Pro $12/month + 200 voice minutes/month fair-use; see `docs/billing.md`. Earlier draft was: "Every account gets the first 2 minutes of voice processing free. After that, when billing is enabled, it is $0.38 per minute — pay-as-you-go, no subscription." That copy was removed when the Pro subscription went live.) |
| FAQ: "ChatGPT forgets your system… we transcribe, classify the intent, and land the result…" | Reframed around Gemini + Notion default destination. Tasks described as "any tasks found", never invented.   |
| Coming soon cards (`Apple Notes`, `Obsidian`, `iPhone app`) linking to Tally | Same three tiles, now passive "coming soon" labels — no outbound form link |
| Waitlist button → `https://tally.so/r/WOjoLP`                    | All CTAs route to `/register` (existing Supabase signup flow)                                                |

The word "Claude" appears nowhere in the new page. The word "Gemini" is
the only AI provider named.

## /app/\* visual leak fix

Before:

- `(app)/app/layout.tsx` rendered children inside a wrapper with no
  background, so the near-black body (`#050506` from `--background`
  on dark mode) showed through wherever a child route left gaps. On
  light mode, the body's cream `#F2EFE5` clashed with `bg-white`
  headers on the (authed) child layout.

After:

- The same wrapper now has `bg-zinc-50 dark:bg-zinc-950 text-zinc-900
  dark:text-zinc-100`, giving every `/app/*` route a calm dashboard
  surface that matches the cards' own dark / light treatments and is
  clearly differentiated from the marketing landing page.

No auth gating, redirect logic, onboarding gate, or data fetch was
modified — only the className on the surrounding `<div>`.

## Routes affected

- New: `/waitlist`
- Visually adjusted: `/app/*` wrapper background (all authenticated
  routes — `/app/record`, `/app/notes`, `/app/notes/[id]`,
  `/app/destinations`, `/app/extensions`, `/app/billing`,
  `/app/onboarding`).
- Untouched: `/`, `/login`, `/register`, `/auth/callback`, all
  `/api/*` routes.

## Verification

```
npm run lint   # see status block below
npm run build  # see status block below
```

## Status

- **Earlybird zip extracted:** yes (`/tmp/earlybird-booster-main`)
- **/waitlist route added:** yes
- **/app visual issue fixed:** yes
- **Backend touched:** no
- **Protected files touched:** no
- **Lint:** see "Final report" block at the end of the commit
- **Build:** see "Final report" block at the end of the commit
- **Safe to PR:** yes (frontend-only, isolated route + one-line dashboard wrapper change)

## Risks remaining

1. `/waitlist` uses a `<style>` element inside a client component for
   scoped CSS variables and keyframes. Tokens are namespaced under
   `.waitlist-shell` so they cannot collide with global tokens, but
   the keyframes (`wl-rotate-in`, `wl-ping`) live in the global
   stylesheet origin while their class consumers are route-local. No
   collision today; rename to `voicebridge-*` if any future component
   adopts the same names.
2. Coming-soon tiles are passive (no form link). When the team is
   ready to collect interest per-integration, swap the inert tiles
   for a real signup hook against an existing endpoint — do not add
   Tally as an outbound dependency without an audit.
3. The dashboard wrapper now hard-codes a Zinc palette. If the
   product later adopts a brand-tinted neutral, update both the
   landing-page surface tokens (`--bg-primary` family) and this
   wrapper together.
