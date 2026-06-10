'use client';

import { useState, useEffect, useSyncExternalStore } from 'react';
import TTAIRecorder from '@/components/TTAIRecorder';

type BrowserSupport = {
  isHydrated: boolean;
  isIOS: boolean;
  isSafari: boolean;
  unsupportedIOSBrowser: boolean;
};

const INITIAL_SUPPORT: BrowserSupport = {
  isHydrated: false,
  isIOS: false,
  isSafari: false,
  unsupportedIOSBrowser: false,
};

function detectBrowserSupport(): Omit<BrowserSupport, 'isHydrated'> {
  if (typeof navigator === 'undefined') {
    return { isIOS: false, isSafari: false, unsupportedIOSBrowser: false };
  }
  const ua = navigator.userAgent ?? '';
  const platform = (navigator as Navigator & { platform?: string }).platform ?? '';
  const maxTouchPoints = navigator.maxTouchPoints ?? 0;

  const isIOS =
    /iPhone|iPad|iPod/.test(ua) ||
    (platform === 'MacIntel' && maxTouchPoints > 1);

  const isOtherEngine = /CriOS|FxiOS|EdgiOS|OPiOS|YaBrowser|Chrome|Firefox|Edg\/|OPR\//.test(
    ua,
  );
  const isInAppWebview =
    /(FBAN|FBAV|Instagram|Line|MicroMessenger|WhatsApp|GSA|Snapchat|Discord|LinkedInApp|Pinterest|Gmail|TikTok|Twitter)/i.test(
      ua,
    );

  const isSafari = /Safari/.test(ua) && !isOtherEngine && !isInAppWebview;
  const unsupportedIOSBrowser = isIOS && !isSafari;

  return { isIOS, isSafari, unsupportedIOSBrowser };
}

let CACHED_SUPPORT: BrowserSupport | null = null;
function emptySubscribe() { return () => {}; }
function clientSnapshot(): BrowserSupport {
  if (!CACHED_SUPPORT) {
    CACHED_SUPPORT = { isHydrated: true, ...detectBrowserSupport() };
  }
  return CACHED_SUPPORT;
}
function serverSnapshot(): BrowserSupport { return INITIAL_SUPPORT; }

export default function RecordCaptureFlow({ displayName }: { displayName?: string }) {
  // Browser support syncing to avoid SSR hydration mismatches
  const support = useSyncExternalStore(emptySubscribe, clientSnapshot, serverSnapshot);

  return (
    <div className="flex flex-col items-center justify-center w-full flex-1 gap-2.5 relative select-none">
      
      <section aria-label="Interactive voice agent" className="w-full max-w-lg relative animate-fade-in">
        {!support.isHydrated ? (
          <div className="flex h-[360px] sm:h-[623px] w-full items-center justify-center rounded-xl border border-dashed border-[color:var(--border-default)] bg-[color:var(--bg-elevated)] text-[10px] font-mono text-[color:var(--text-muted)] uppercase tracking-wider">
            Loading voice agent context…
          </div>
        ) : support.unsupportedIOSBrowser ? (
          <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-red-500 font-mono text-[10px] leading-relaxed flex flex-col gap-2.5">
            <p>Voice agent recording is not supported inside iOS's custom wrappers. Please launch in standard Safari or swap to a PC browser.</p>
          </div>
        ) : (
          <div className="relative w-full">
            {/* Cinematic breathing rings positioned around the embedded iframe component */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0 scale-95 sm:scale-100">
              <div
                className="absolute rounded-full border border-[color:var(--accent)]/[0.04] animate-ring-breathe-slower"
                style={{ width: '106%', height: '106%' }}
              />
              <div
                className="absolute rounded-full border border-[color:var(--accent)]/[0.06] animate-ring-breathe-slow"
                style={{ width: '103%', height: '103%' }}
              />
              <div
                className="absolute rounded-full border border-[color:var(--accent)]/[0.08] animate-ring-breathe"
                style={{ width: '100%', height: '100%' }}
              />
            </div>
            <div className="relative z-10 w-full">
              <TTAIRecorder />
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
