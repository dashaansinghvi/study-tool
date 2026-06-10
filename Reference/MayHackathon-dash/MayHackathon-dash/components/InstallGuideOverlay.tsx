'use client';

import { useEffect } from 'react';
import InstallShareGuideOverlay from '@/components/InstallShareGuideOverlay';

// Dimmed-page install guide. Renders nothing until `open` flips true,
// then takes over the viewport. Two visual layouts:
//   - iOS variants (ios-safari + ios-other) delegate to
//     InstallShareGuideOverlay, which is a minimal-text visual: dim
//     backdrop, top-right green ring on the Share-icon area, arrow
//     pointing at it, two-line callout, plus a compact bottom card
//     with three numbered steps. The brief was: "feel like the
//     screenshot the user marked with a green circle."
//   - Android / generic keep the original bottom-sheet card with a
//     small up-arrow hint for the browser menu.
//
// Honest scope (per the iOS / Android reality):
//   - We CANNOT trigger Add-to-Home-Screen from JS.
//   - We CANNOT open Safari from a non-Safari iOS browser.
//   - So this is *guidance only* — clear steps, a tasteful visual
//     hint pointing roughly at where the Share / menu button lives,
//     and a "Copy Safari link" button so the user can paste into
//     Safari themselves when they're stuck in Chrome / an in-app
//     webview.

export type InstallVariant =
  | 'ios-safari'
  | 'ios-other'
  | 'android'
  | 'generic';

type Step = string;

function getContent(variant: InstallVariant): {
  title: string;
  steps: Step[];
  hint?: string;
  showArrow: boolean;
} {
  switch (variant) {
    case 'ios-safari':
      return {
        title: 'Install VoiceBridge on iPhone',
        steps: [
          'Tap the Share button.',
          'Choose "Add to Home Screen."',
          'Tap "Add."',
        ],
        hint: 'The Share button may be at the top or bottom depending on your browser settings.',
        showArrow: true,
      };
    case 'ios-other':
      return {
        title: 'Install from Safari',
        steps: [
          'Tap "Copy Safari link."',
          'Open Safari.',
          'Paste the link.',
          'Tap Share.',
          'Choose "Add to Home Screen."',
        ],
        hint: 'iPhone installs from Safari only — other browsers can’t add to your home screen.',
        showArrow: false,
      };
    case 'android':
      return {
        title: 'Install VoiceBridge on Android',
        steps: [
          'Tap the browser menu.',
          'Choose "Install app" or "Add to Home screen."',
          'Follow the prompts to install.',
        ],
        hint: 'The browser menu is usually at the top-right of Chrome.',
        showArrow: true,
      };
    case 'generic':
    default:
      return {
        title: 'Install VoiceBridge',
        steps: [
          'Open your browser menu.',
          'Choose "Install app" or "Add to Home Screen."',
        ],
        showArrow: false,
      };
  }
}

export default function InstallGuideOverlay({
  open,
  variant,
  onClose,
}: {
  open: boolean;
  variant: InstallVariant;
  onClose: () => void;
}) {
  // Lock body scroll + listen for Escape while the overlay is open.
  // Pure side effects, no setState → no react-hooks/set-state-in-effect.
  useEffect(() => {
    if (!open || variant === 'ios-safari' || variant === 'ios-other') return;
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
  }, [open, onClose, variant]);

  // iOS variants get the visual share guide. The dedicated overlay
  // owns its own backdrop, scroll lock, and Escape listener.
  if (variant === 'ios-safari' || variant === 'ios-other') {
    return (
      <InstallShareGuideOverlay open={open} mode={variant} onClose={onClose} />
    );
  }

  if (!open) return null;

  const { title, steps, hint, showArrow } = getContent(variant);
  const arrowVerticalClass = 'top-3 right-3';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-guide-title"
      className="fixed inset-0 z-[100] flex flex-col"
    >
      {/* Backdrop — tap or Escape to close. */}
      <button
        type="button"
        aria-label="Close install steps"
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default bg-black/75 backdrop-blur-sm"
      />

      {/* Arrow hint — purely visual; we can't introspect browser chrome. */}
      {showArrow && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute ${arrowVerticalClass} flex flex-col items-end gap-1.5`}
        >
          <svg
            width="40"
            height="40"
            viewBox="0 0 24 24"
            fill="none"
            stroke="white"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="drop-shadow-lg"
          >
            <line x1="12" y1="20" x2="12" y2="4" />
            <polyline points="6 10 12 4 18 10" />
          </svg>
          <span className="max-w-[160px] rounded-full bg-white/15 px-2.5 py-1 text-right text-[10px] font-mono uppercase tracking-wider text-white backdrop-blur">
            Look for the Share icon: square with an arrow.
          </span>
        </div>
      )}

      {/* Sheet — bottom on mobile, centred on ≥sm */}
      <div className="relative mt-auto w-full sm:m-auto sm:max-w-md">
        <div className="rounded-t-2xl border border-zinc-800 bg-zinc-950 px-5 py-6 text-zinc-100 sm:rounded-2xl sm:px-7 sm:py-7">
          <div className="mb-4 flex items-start justify-between gap-3">
            <h2
              id="install-guide-title"
              className="text-lg font-semibold tracking-tight text-zinc-50"
            >
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="-mr-2 -mt-2 inline-flex h-8 w-8 items-center justify-center rounded-full text-xl text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-zinc-100"
            >
              ×
            </button>
          </div>

          <ol className="flex flex-col gap-2 text-sm leading-relaxed text-zinc-200">
            {steps.map((s, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-[11px] font-semibold text-zinc-300">
                  {i + 1}
                </span>
                <span>{s}</span>
              </li>
            ))}
          </ol>

          {hint && (
            <p className="mt-4 rounded-lg border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-xs leading-relaxed text-zinc-400">
              {hint}
            </p>
          )}

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center rounded-lg px-3 py-2 text-sm font-medium text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-zinc-100"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
