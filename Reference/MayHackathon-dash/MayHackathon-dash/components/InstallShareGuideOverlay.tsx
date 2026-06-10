'use client';

import { useEffect, useState } from 'react';

// iOS install guide overlay. We deliberately do NOT pretend to circle
// or pinpoint the browser's Share button — browser chrome lives
// outside the webpage viewport, so any "precise" highlight would only
// line up on one specific iOS browser configuration and look broken
// everywhere else. Instead we draw a single bold cue pointing up and
// to the right and tell the user, in plain language, that the Share
// icon lives in the browser bar (not inside VoiceBridge).
//
// Two modes:
//   ios-safari → "Install VoiceBridge" — three numbered steps, no
//                copy-link emphasis.
//   ios-other  → "Install from Safari"  — adds a "Copy Safari link"
//                button so users in Chrome / Firefox / Edge for iOS
//                or an in-app webview can paste the URL into Safari.

export type IOSGuideMode = 'ios-safari' | 'ios-other';

const SAFARI_URL = 'https://www.voicebridgeai.xyz/app/record';
const GREEN = '#22c55e';

async function copyAppLink(): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(SAFARI_URL);
      return true;
    }
    const el = document.createElement('textarea');
    el.value = SAFARI_URL;
    el.setAttribute('readonly', '');
    el.style.position = 'absolute';
    el.style.left = '-9999px';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export default function InstallShareGuideOverlay({
  open,
  mode,
  onClose,
}: {
  open: boolean;
  mode: IOSGuideMode;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleCopy = async () => {
    const ok = await copyAppLink();
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Install VoiceBridge"
      className="fixed inset-0 z-[100]"
    >
      {/* Dim, tap-to-close backdrop. */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close install guide"
        className="absolute inset-0 h-full w-full cursor-default bg-black/80 backdrop-blur-sm"
      />

      {/* Top-right cue. Large up-and-right arrow + two short lines.
          We anchor it inside the safe area so the arrow stays in the
          page but reads as a gesture toward the browser bar above. */}
      <div
        className="pointer-events-none absolute flex flex-col items-end gap-3 text-right text-white"
        style={{
          top: 'calc(env(safe-area-inset-top, 0px) + 24px)',
          right: '18px',
          maxWidth: 'min(280px, 75vw)',
        }}
      >
        <svg
          width="88"
          height="100"
          viewBox="0 0 88 100"
          fill="none"
          aria-hidden="true"
          className="drop-shadow-[0_2px_8px_rgba(0,0,0,0.55)]"
        >
          {/* Curved shaft sweeping from lower-left up to the upper-right. */}
          <path
            d="M14 92 C 14 56, 30 28, 70 12"
            stroke={GREEN}
            strokeWidth="5"
            strokeLinecap="round"
            fill="none"
          />
          {/* Arrowhead pointing up-and-right. */}
          <polyline
            points="56 8 74 8 74 26"
            stroke={GREEN}
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
        <div className="flex flex-col gap-1">
          <span
            className="text-base font-semibold leading-tight sm:text-lg"
            style={{ color: GREEN }}
          >
            Tap the Share icon in your browser bar
          </span>
          <span className="text-sm leading-snug text-white/85">
            Then Add to Home Screen
          </span>
        </div>
      </div>

      {/* Compact bottom card. Secondary to the top cue — shorter,
          numbered steps, optional Copy Safari link for non-Safari iOS,
          explicit Close. */}
      <div
        className="absolute inset-x-4 mx-auto rounded-2xl border border-white/10 bg-zinc-950 p-4 text-zinc-100 shadow-2xl sm:p-5"
        style={{
          bottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)',
          maxWidth: 'min(420px, calc(100vw - 32px))',
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-sm font-semibold text-zinc-50">
            {mode === 'ios-safari' ? 'Install VoiceBridge' : 'Install from Safari'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-1 -mt-1 inline-flex h-7 w-7 items-center justify-center rounded-full text-lg leading-none text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-zinc-100"
          >
            ×
          </button>
        </div>

        <ol className="mt-3 flex flex-col gap-1.5 text-sm leading-relaxed text-zinc-200">
          {mode === 'ios-safari' ? (
            <>
              <Step n={1}>Tap the Share icon in your browser bar.</Step>
              <Step n={2}>Choose “Add to Home Screen.”</Step>
              <Step n={3}>Tap “Add.”</Step>
            </>
          ) : (
            <>
              <Step n={1}>Copy the Safari link.</Step>
              <Step n={2}>Open Safari and paste it.</Step>
              <Step n={3}>Tap Share → Add to Home Screen.</Step>
            </>
          )}
        </ol>

        {mode === 'ios-other' && (
          <div className="mt-3">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex w-full items-center justify-center rounded-lg bg-zinc-50 px-4 py-2 text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-200 sm:w-auto"
            >
              {copied ? 'Copied.' : 'Copy Safari link'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Step({
  n,
  children,
}: {
  n: number;
  children: React.ReactNode;
}) {
  return (
    <li className="flex items-start gap-2">
      <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-[11px] font-semibold text-zinc-300">
        {n}
      </span>
      <span>{children}</span>
    </li>
  );
}
