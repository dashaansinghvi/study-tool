'use client';

import { useState, useEffect } from 'react';

export default function WelcomeToast({ displayName }: { displayName: string }) {
  const [visible, setVisible] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    
    if (typeof window === 'undefined') return;

    // Check if greeting is disabled in Settings
    const disabled = localStorage.getItem('voicebridge-show-greeting') === 'false';
    if (disabled) return;

    const now = Date.now();
    const lastGreeting = localStorage.getItem('voicebridge-last-greeting');
    const oneHour = 3600000; // 1 hour in ms

    if (!lastGreeting || now - parseInt(lastGreeting, 10) > oneHour) {
      // Set new timestamp and show the banner after a brief micro-delay
      localStorage.setItem('voicebridge-last-greeting', String(now));
      
      const showTimer = setTimeout(() => {
        setVisible(true);
      }, 500);

      // Auto fade-out after 5 seconds
      const fadeTimer = setTimeout(() => {
        setVisible(false);
      }, 5500);

      return () => {
        clearTimeout(showTimer);
        clearTimeout(fadeTimer);
      };
    }
  }, []);

  if (!mounted || !visible) return null;

  return (
    <div
      role="status"
      className="fixed bottom-24 right-4 z-50 w-full max-w-sm rounded-xl border border-[color:var(--border-accent)]/20 bg-[color:var(--bg-elevated)]/90 backdrop-blur-md p-4 shadow-[0_4px_30px_rgba(0,0,0,0.2)] animate-slide-in flex items-center justify-between gap-4 font-mono text-[11px] leading-relaxed transition-all duration-500 gpu-layer"
      style={{
        boxShadow: '0 8px 32px 0 rgba(164, 120, 100, 0.08), inset 0 0 0 1px rgba(255, 255, 255, 0.03)',
      }}
    >
      <div className="flex items-center gap-3">
        <span className="flex h-2 w-2 relative">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[color:var(--accent)] opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-[color:var(--accent)]"></span>
        </span>
        <div className="flex flex-col gap-0.5">
          <p className="font-bold text-[color:var(--text-primary)]">
            👋 Welcome back, {displayName}!
          </p>
          <p className="text-[10px] text-[color:var(--text-secondary)]">
            Premium voice pipeline is ready for capture.
          </p>
        </div>
      </div>
      
      <button
        type="button"
        onClick={() => setVisible(false)}
        className="text-[color:var(--text-muted)] hover:text-[color:var(--text-primary)] transition-colors h-5 w-5 flex items-center justify-center rounded-md border border-[color:var(--border-default)] hover:border-[color:var(--border-hover)] bg-[color:var(--bg-subtle)] text-xs cursor-pointer"
        aria-label="Dismiss greeting"
      >
        &times;
      </button>
    </div>
  );
}
