'use client';

import { useState, useSyncExternalStore } from 'react';
import InstallGuideOverlay, {
  type InstallVariant,
} from '@/components/InstallGuideOverlay';

// Mobile / tablet-only Add-to-Home-Screen guidance card.
//
// Rules (per design):
//   - Render nothing on desktop.
//   - Render nothing when the app is already running as an installed PWA
//     (display-mode: standalone | fullscreen | minimal-ui, or iOS' legacy
//     navigator.standalone). Standalone ALWAYS wins.
//   - Render nothing when the user has tapped "Not now" on this device
//     (localStorage key voicebridge_install_dismissed) AND is not in
//     standalone — installation still hides the card no matter what.
//   - When Android Chrome fires `appinstalled`, set the dismissed flag so
//     the card disappears immediately and stays gone on subsequent loads
//     where the matchMedia signal may not flip until the user opens the
//     standalone app explicitly.
//   - iOS cannot trigger Add-to-Home-Screen from a website button, so we
//     never show one — only copy instructions and a Copy-link helper.
//   - SSR returns a neutral "hidden" snapshot so the server output is
//     stable and there's no hydration mismatch.

type Platform = 'ios' | 'android' | 'mobile-other' | 'desktop';

type InstallEnv = {
  isHydrated: boolean;
  platform: Platform;
  isSafari: boolean;
  isStandalone: boolean;
  isDismissed: boolean;
};

const HIDDEN: InstallEnv = {
  isHydrated: false,
  platform: 'desktop',
  isSafari: false,
  isStandalone: false,
  isDismissed: false,
};

const DISMISS_KEY = 'voicebridge_install_dismissed';

function isStandaloneNow(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof window.matchMedia === 'function') {
    const queries = [
      '(display-mode: standalone)',
      '(display-mode: fullscreen)',
      '(display-mode: minimal-ui)',
    ];
    for (const q of queries) {
      try {
        if (window.matchMedia(q).matches) return true;
      } catch {
        // Some embedded webviews throw on unknown queries — keep checking.
      }
    }
  }
  if (typeof navigator !== 'undefined') {
    if ((navigator as Navigator & { standalone?: boolean }).standalone === true) {
      return true;
    }
  }
  return false;
}

function isDismissedFromStorage(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(DISMISS_KEY) === 'true';
  } catch {
    return false;
  }
}

function detectInstallEnv(): Omit<InstallEnv, 'isHydrated'> {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') {
    return {
      platform: 'desktop',
      isSafari: false,
      isStandalone: false,
      isDismissed: false,
    };
  }
  const ua = navigator.userAgent ?? '';
  const platformStr =
    (navigator as Navigator & { platform?: string }).platform ?? '';
  const maxTouchPoints = navigator.maxTouchPoints ?? 0;

  const isIOS =
    /iPhone|iPad|iPod/.test(ua) ||
    (platformStr === 'MacIntel' && maxTouchPoints > 1);
  const isAndroid = /Android/.test(ua);
  const isOtherMobileUA = /Mobile|Tablet/.test(ua);
  const isNarrowTouch =
    maxTouchPoints > 0 &&
    (window.innerWidth ?? 0) > 0 &&
    window.innerWidth <= 1024;

  const isOtherEngine =
    /CriOS|FxiOS|EdgiOS|OPiOS|YaBrowser|Chrome|Firefox|Edg\/|OPR\//.test(ua);
  const isInAppWebview =
    /(FBAN|FBAV|Instagram|Line|MicroMessenger|WhatsApp|GSA|Snapchat|Discord|LinkedInApp|Pinterest|Gmail|TikTok|Twitter)/i.test(
      ua,
    );
  const isSafari = /Safari/.test(ua) && !isOtherEngine && !isInAppWebview;

  let platform: Platform = 'desktop';
  if (isIOS) platform = 'ios';
  else if (isAndroid) platform = 'android';
  else if (isOtherMobileUA || isNarrowTouch) platform = 'mobile-other';

  return {
    platform,
    isSafari,
    isStandalone: isStandaloneNow(),
    isDismissed: isDismissedFromStorage(),
  };
}

// ─────────────────────────────────────────────────────────────
// Reactive store: re-snapshot when matchMedia / appinstalled /
// dismissed-via-click flip. Listeners are attached lazily and torn
// down once the last subscriber unmounts.
// ─────────────────────────────────────────────────────────────

let CACHED: InstallEnv | null = null;
const subscribers = new Set<() => void>();
let mqlList: MediaQueryList[] | null = null;
let mqlHandler: ((e?: MediaQueryListEvent) => void) | null = null;
let appInstalledHandler: (() => void) | null = null;
let beforeInstallHandler: ((e: Event) => void) | null = null;

function getMatchMediaList(): MediaQueryList[] {
  if (mqlList) return mqlList;
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    mqlList = [];
    return mqlList;
  }
  const queries = [
    '(display-mode: standalone)',
    '(display-mode: fullscreen)',
    '(display-mode: minimal-ui)',
  ];
  const out: MediaQueryList[] = [];
  for (const q of queries) {
    try {
      out.push(window.matchMedia(q));
    } catch {
      // ignore — embedded webviews can throw on unknown queries
    }
  }
  mqlList = out;
  return out;
}

function invalidateAndNotify(): void {
  CACHED = null;
  for (const cb of subscribers) cb();
}

function attachListeners(): void {
  if (mqlHandler || typeof window === 'undefined') return;
  mqlHandler = () => invalidateAndNotify();
  for (const mql of getMatchMediaList()) {
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', mqlHandler);
    } else if (typeof (mql as { addListener?: (cb: () => void) => void })
      .addListener === 'function') {
      // Safari < 14 fallback.
      (mql as unknown as { addListener: (cb: () => void) => void }).addListener(
        mqlHandler,
      );
    }
  }

  appInstalledHandler = () => {
    // Once Android Chrome (or any Chromium browser) confirms an install via
    // `appinstalled`, persist the dismissed flag so the card hides
    // immediately on this device — the display-mode media query may not
    // flip until the user re-opens via the home-screen icon, but the
    // intent is already settled.
    try {
      window.localStorage.setItem(DISMISS_KEY, 'true');
    } catch {
      // localStorage can be blocked (private mode, third-party iframes).
      // We still want the in-memory snapshot to reflect "dismissed", which
      // invalidateAndNotify() will pick up via isStandaloneNow eventually.
    }
    invalidateAndNotify();
  };
  window.addEventListener('appinstalled', appInstalledHandler);

  // Track beforeinstallprompt userChoice — if Chrome's own banner is
  // accepted, hide the card without waiting for the asynchronous
  // `appinstalled` (which still fires, but later).
  beforeInstallHandler = (event: Event) => {
    const e = event as Event & {
      userChoice?: Promise<{ outcome: 'accepted' | 'dismissed' }>;
    };
    if (e.userChoice && typeof e.userChoice.then === 'function') {
      e.userChoice
        .then((choice) => {
          if (choice?.outcome === 'accepted') {
            try {
              window.localStorage.setItem(DISMISS_KEY, 'true');
            } catch {
              // see note above
            }
            invalidateAndNotify();
          }
        })
        .catch(() => {
          // userChoice rejected — leave the card visible.
        });
    }
  };
  window.addEventListener('beforeinstallprompt', beforeInstallHandler);
}

function detachListeners(): void {
  if (!mqlHandler && !appInstalledHandler && !beforeInstallHandler) return;
  if (mqlHandler) {
    for (const mql of getMatchMediaList()) {
      if (typeof mql.removeEventListener === 'function') {
        mql.removeEventListener('change', mqlHandler);
      } else if (
        typeof (mql as { removeListener?: (cb: () => void) => void })
          .removeListener === 'function'
      ) {
        (mql as unknown as { removeListener: (cb: () => void) => void }).removeListener(
          mqlHandler,
        );
      }
    }
    mqlHandler = null;
  }
  if (typeof window !== 'undefined') {
    if (appInstalledHandler) {
      window.removeEventListener('appinstalled', appInstalledHandler);
      appInstalledHandler = null;
    }
    if (beforeInstallHandler) {
      window.removeEventListener('beforeinstallprompt', beforeInstallHandler);
      beforeInstallHandler = null;
    }
  }
}

function subscribe(cb: () => void): () => void {
  attachListeners();
  subscribers.add(cb);
  return () => {
    subscribers.delete(cb);
    if (subscribers.size === 0) detachListeners();
  };
}

function clientSnapshot(): InstallEnv {
  if (!CACHED) {
    CACHED = { isHydrated: true, ...detectInstallEnv() };
  }
  return CACHED;
}

function serverSnapshot(): InstallEnv {
  return HIDDEN;
}

// ─────────────────────────────────────────────────────────────

export default function MobileInstallInstructions() {
  const env = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const [overlayOpen, setOverlayOpen] = useState(false);

  // Hide until hydration tells us what we're on. Standalone ALWAYS wins —
  // even if the dismissed flag is set, we never render once the app is
  // installed and launched from the home screen.
  if (!env.isHydrated) return null;
  if (env.isStandalone) return null;
  if (env.platform === 'desktop') return null;
  if (env.isDismissed) return null;

  const dismiss = () => {
    try {
      window.localStorage.setItem(DISMISS_KEY, 'true');
    } catch {
      // localStorage may be blocked. Invalidate anyway so the in-memory
      // snapshot still picks up isDismissed via the next re-detect.
    }
    invalidateAndNotify();
  };

  const title =
    env.platform === 'ios'
      ? 'Install VoiceBridge on iPhone'
      : env.platform === 'android'
        ? 'Install VoiceBridge on Android'
        : 'Install VoiceBridge';

  const body =
    env.platform === 'ios' ? (
      <>
        <p>
          Open this page in Safari, tap{' '}
          <span className="font-medium">Share</span>, then choose{' '}
          <span className="font-medium">Add to Home Screen</span>.
        </p>
        {!env.isSafari && (
          <p className="text-zinc-600 dark:text-zinc-400">
            On iPhone, installation works from Safari.
          </p>
        )}
      </>
    ) : env.platform === 'android' ? (
      <p>
        Open this page in Chrome, tap the browser menu, then choose{' '}
        <span className="font-medium">Install app</span> or{' '}
        <span className="font-medium">Add to Home screen</span>.
      </p>
    ) : (
      <p>
        Install VoiceBridge from your browser menu using{' '}
        <span className="font-medium">Add to Home Screen</span> or{' '}
        <span className="font-medium">Install app</span>.
      </p>
    );

  const primaryLabel =
    env.platform === 'ios' ? 'Follow install steps' : 'Show install steps';
  const overlayVariant: InstallVariant =
    env.platform === 'ios'
      ? env.isSafari
        ? 'ios-safari'
        : 'ios-other'
      : env.platform === 'android'
        ? 'android'
        : 'generic';

  return (
    <>
      <aside
        aria-label="Install VoiceBridge"
        className="w-full max-w-full overflow-hidden rounded-xl border border-zinc-200 bg-white p-4 text-sm text-zinc-700 shadow-sm dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 sm:p-5"
      >
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
              Install on your phone
            </span>
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
              {title}
            </h3>
          </div>

          <div className="flex flex-col gap-1.5 text-sm leading-relaxed">
            {body}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOverlayOpen(true)}
              className="inline-flex items-center justify-center rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {primaryLabel}
            </button>
            <button
              type="button"
              onClick={dismiss}
              className="inline-flex items-center justify-center rounded-lg px-3 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
            >
              Not now
            </button>
          </div>

          <OtherDevices currentPlatform={env.platform} />
        </div>
      </aside>

      <InstallGuideOverlay
        open={overlayOpen}
        variant={overlayVariant}
        onClose={() => setOverlayOpen(false)}
      />
    </>
  );
}

function OtherDevices({ currentPlatform }: { currentPlatform: Platform }) {
  // "Installing on another device?" — muted secondary block so users on
  // one platform can still skim the other workflow. We hide the row that
  // matches the user's current device (their primary copy already covers
  // it) but always render both rows for `mobile-other` since neither row
  // duplicates that generic guidance.
  const items: Array<{ key: Exclude<Platform, 'desktop' | 'mobile-other'>; text: React.ReactNode }> = [
    {
      key: 'ios',
      text: (
        <>
          <span className="font-medium">iPhone/iPad:</span> open in Safari →
          Share → Add to Home Screen.
        </>
      ),
    },
    {
      key: 'android',
      text: (
        <>
          <span className="font-medium">Android:</span> open in Chrome →
          browser menu → Install app or Add to Home screen.
        </>
      ),
    },
  ];
  const visible = items.filter((it) => it.key !== currentPlatform);
  if (visible.length === 0) return null;
  return (
    <div className="mt-1 flex flex-col gap-1 border-t border-zinc-200 pt-3 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
      <span className="font-mono uppercase tracking-wider text-zinc-500">
        Installing on another device?
      </span>
      <ul className="flex flex-col gap-0.5">
        {visible.map((it) => (
          <li key={it.key} className="leading-relaxed">
            {it.text}
          </li>
        ))}
      </ul>
    </div>
  );
}
