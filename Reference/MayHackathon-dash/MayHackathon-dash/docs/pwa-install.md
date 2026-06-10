# VoiceBridge — PWA install

VoiceBridge ships a standard web-app manifest at `/manifest.json` so
phones can pin it to the home screen. The app does **not** run a heavy
install overlay. Instead, three pages render a small mobile/tablet-only
card (`components/MobileInstallInstructions.tsx`) that explains how to
install — and renders nothing on desktop or when the user is already
inside the installed PWA.

## What the card detects

The card is a client component that reads `navigator.userAgent`,
`navigator.platform`, `navigator.maxTouchPoints`, `window.innerWidth`,
the `display-mode: standalone | fullscreen | minimal-ui` media queries,
iOS's legacy `navigator.standalone`, and a `localStorage` "dismissed"
flag. SSR returns a neutral "hidden" snapshot, so the card never
appears on the first paint and there is no hydration mismatch.

The component lives behind a `useSyncExternalStore` subscription that
attaches `change` listeners to all three `display-mode` media queries,
plus `appinstalled` and `beforeinstallprompt` events on `window`. When
any of those fire, the cached snapshot is invalidated and React
re-reads; listeners detach automatically once the last instance
unmounts.

| Detection | Behavior |
|---|---|
| Already running standalone (PWA installed; any of `display-mode: standalone | fullscreen | minimal-ui`, or iOS `navigator.standalone`) | Render nothing. **Standalone always wins** — even if the dismissed flag is set. |
| Desktop UA + no narrow touch viewport | Render nothing. |
| Dismissed via "Not now" or via `appinstalled` event | Render nothing on this device until `localStorage[voicebridge_install_dismissed]` is cleared (or the user opens the installed app, which wins anyway). |
| iPhone / iPad / iPadOS-on-Mac | iOS card (Safari → Share → Add to Home Screen). |
| Android | Android card (Chrome menu → Install app / Add to Home screen). |
| Other mobile/tablet (stripped UA, in-app webview, etc.) | Generic card ("install from your browser menu using Add to Home Screen or Install app"). |
| iOS but not Safari | Same iOS card plus a line: "On iPhone, installation works from Safari." |

### Installed-state events

- **`matchMedia('(display-mode: standalone | fullscreen | minimal-ui)')
  change`** — covers the case where the app transitions into standalone
  display while the page is still open.
- **`appinstalled`** — fires after Chrome / Edge / any Chromium browser
  confirms an install (including via its own native banner). The handler
  sets `localStorage[voicebridge_install_dismissed] = "true"` so the
  card disappears immediately, even if the `display-mode` media query
  has not flipped yet.
- **`beforeinstallprompt`** — we do **not** intercept the prompt or
  render a custom install button. We do, however, listen for the
  associated `userChoice` promise; if the user accepts the browser's
  own banner we set the dismissed flag right away. If the user
  dismisses, the card stays visible.

### "Not now" dismiss

The card includes a **Not now** secondary button. Tapping it writes
`localStorage[voicebridge_install_dismissed] = "true"` and re-renders.
Behaviors:

- The flag is per-browser-per-device (`localStorage` is origin-scoped),
  not per-account.
- Clearing site data resets it — the card will reappear.
- Standalone overrides the flag (a user who dismissed, then installed,
  then opens via the home-screen icon, will not see the card inside
  the PWA).

## Per-platform copy

### iPhone / iPad

> **Install VoiceBridge on iPhone**
>
> Open this page in Safari, tap **Share**, then choose **Add to Home Screen**.
>
> (If you arrived from Chrome / Firefox / Edge for iOS or an in-app
> browser: "On iPhone, installation works from Safari.")

There is **no** one-click install button on iOS — Safari does not let a
website call up the Add-to-Home-Screen sheet. The card surfaces a
**Copy app link** button instead so the user can paste the URL into
Safari.

### Android

> **Install VoiceBridge on Android**
>
> Open this page in Chrome, tap the browser menu, then choose **Install
> app** or **Add to Home screen**.

Chrome on Android sometimes shows a native install prompt of its own.
We do not intercept it — the card is purely informational and does not
register a `beforeinstallprompt` listener.

### Other mobile / tablet

> **Install VoiceBridge**
>
> Install VoiceBridge from your browser menu using **Add to Home Screen**
> or **Install app**.

### Desktop

Intentionally not shown. Desktop users do not see the card, and there
is no equivalent "install" workflow we want to surface on desktop right
now.

## Where the card appears

- `/` — public landing page (above the magic-link fallback details)
- `/app/onboarding` — above the "Continue without connecting" footer
- `/app/record` — between the setup banner and the capture flow

All three placements respect the same hiding rules — the card silently
no-ops on desktop and inside the installed PWA.

## Install steps overlay

When the user taps the primary button on the install card — **Follow
install steps** (iOS) or **Show install steps** (Android / other
mobile) — a fixed-positioned, full-viewport `role="dialog"
aria-modal="true"` opens. There are two visual layouts:

### iOS install overlay (`components/InstallShareGuideOverlay.tsx`)

For `ios-safari` and `ios-other` the overlay is intentionally
**minimal-text** and uses a single bold cue at the top-right instead
of trying to pinpoint the browser's Share icon. The Share icon lives
in the browser bar, *outside* the webpage viewport — any "precise"
highlight would only align on one iOS browser configuration and look
broken everywhere else. We say so in plain language.

- Semi-opaque black backdrop (`bg-black/80 backdrop-blur-sm`) dims
  everything behind. Tap-to-close.
- Top-right cue (safe-area-aware: `top: calc(env(safe-area-inset-top,
  0px) + 24px); right: 18px`):
  - A large green (`#22c55e`) SVG arrow sweeping up-and-right toward
    the browser bar.
  - Caption: **Tap the Share icon in your browser bar** with a
    secondary line **Then Add to Home Screen**.
  - The wording makes it explicit that the Share icon is in the
    browser bar, not inside VoiceBridge. There is no fake target
    ring — the arrow is a *gesture* toward the chrome above, not a
    pointer to a specific pixel.
- Compact bottom mini-card (max-w 420px, centred, safe-area-aware
  `bottom: calc(env(safe-area-inset-bottom, 0px) + 16px)`) carries
  three numbered steps and an explicit Close button:
  - **ios-safari** — Title "Install VoiceBridge"; steps: 1) Tap the
    Share icon in your browser bar. 2) Choose "Add to Home Screen."
    3) Tap "Add."
  - **ios-other** — Title "Install from Safari"; steps: 1) Copy the
    Safari link. 2) Open Safari and paste it. 3) Tap Share → Add to
    Home Screen. Inline **Copy Safari link** button is shown; the
    Safari case intentionally does not emphasise copy-link.

### Android / generic bottom-sheet (`components/InstallGuideOverlay.tsx`)

For `android` and `generic` the older bottom-sheet card stays — same
backdrop and Escape-to-close handling, but the layout is a centred
card on ≥sm and the arrow hint is a small icon at top-right with a
caption:

| Variant | Title | Steps | Arrow hint |
|---|---|---|---|
| `android` | "Install VoiceBridge on Android" | 1. Tap the browser menu. 2. Choose "Install app" or "Add to Home screen." 3. Follow the prompts. | Up-arrow icon top-right + "The browser menu is usually at the top-right of Chrome." |
| `generic` | "Install VoiceBridge" | 1. Open your browser menu. 2. Choose "Install app" or "Add to Home Screen." | None. |

## Copy-link helper

The "Copy Safari link" button inside the **ios-other** overlay (and the
matching button on the unsupported-iOS voice card on `/app/record`)
writes the production URL `https://www.voicebridgeai.xyz/app/record` to
the clipboard via `navigator.clipboard.writeText`. If the Clipboard API
is unavailable or blocked, the helper falls back to a temporary
off-screen `<textarea>` + `document.execCommand('copy')`. On success
the button label flips to **Copied.** for two seconds. The raw URL is
**never** rendered inside the card — keeping a long URL out of the
layout removes the horizontal-overflow / line-break problem we hit on
narrow mobile widths.

## Unsupported-iOS voice card (`/app/record`)

When the iOS browser detector classifies the runtime as `iOS && !Safari`
(see `components/RecordCaptureFlow.tsx`), the voice section replaces
the ToughTongue iframe with an amber card titled **Open in Safari or
install the app**. Three actions:

- **Copy Safari link** — copies the production URL.
- **Follow install steps** — opens the install overlay with variant
  `ios-other`.
- **Use manual transcript** — switches the capture-mode tab to **Paste
  transcript** so the user can still create a note.

## "Installing on another device?"

Underneath the device-specific primary copy, the card includes a small
muted block titled **Installing on another device?**. It lists the
*other* platform's flow in one line so a user on an iPhone can still
skim the Android workflow (and vice versa) without leaving the card.
The row matching the current device is omitted to keep the block from
duplicating the primary instructions. On "other mobile/tablet" (no
clear platform match) the primary copy is already generic, so the
secondary block is hidden.

## Manifest

`public/manifest.json`:

```
{
  "name": "VoiceBridge AI",
  "short_name": "VoiceBridge",
  "description": "Speak notes, auto-extract checklist tasks, and sync to Notion seamlessly.",
  "start_url": "/app/record",
  "display": "standalone",
  "orientation": "portrait",
  "background_color": "#0c0a09",
  "theme_color": "#8b5a2b",
  "icons": [
    { "src": "/logo/voicebridge-mark@1x.png", "sizes": "128x128", "type": "image/png" },
    { "src": "/logo/voicebridge-mark@2x.png", "sizes": "256x256", "type": "image/png" },
    { "src": "/logo/voicebridge-mark@3x.png", "sizes": "512x512", "type": "image/png" }
  ]
}
```

Critical fields for install:

- `name` / `short_name` — used on the home-screen icon label.
- `start_url: /app/record` — the installed PWA opens straight into the
  capture flow.
- `display: standalone` — removes browser chrome when launched from the
  home screen.
- `icons` — must point at the home-screen marks shipped in
  `public/logo/`.

If any of these regress, the install card stays visible but
home-screen behavior (icon, splash, standalone window) degrades.

## What we explicitly did **not** add

- No custom install button bound to `beforeinstallprompt` — Chrome's
  own banner is enough, and we only listen for its `userChoice` to set
  the dismissed flag on accept.
- No full-screen install overlay.
- No arrow / pointer overlays that direct the user to browser UI.
- No desktop install nudge.
- No iOS one-click install button (the platform does not allow it).
