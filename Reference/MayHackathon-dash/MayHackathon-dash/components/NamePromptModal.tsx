'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function NamePromptModal({
  currentName,
}: {
  currentName?: string | null;
}) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    // Show modal if the display name is missing, empty, or a generic "demo" / "demo user" placeholder.
    const isPlaceholder =
      !currentName ||
      currentName.trim() === '' ||
      currentName.toLowerCase() === 'demo' ||
      currentName.toLowerCase() === 'demo user' ||
      currentName.toLowerCase() === 'user demo';

    if (isPlaceholder) {
      setIsOpen(true);
    }
  }, [currentName]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setError('Please enter a valid name.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      const res = await fetch('/api/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ display_name: trimmed }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || 'Failed to update name.');
      }

      setIsOpen(false);
      // Trigger a hard refresh of Server Components to load the new name globally in headers
      router.refresh();
    } catch (err: any) {
      setError(err.message || 'An error occurred. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-fade-in">
      {/* Dynamic Halo Glow Backdrop */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full animate-pulse-slow"
          style={{
            width: 450,
            height: 450,
            background: 'radial-gradient(circle, rgba(164,120,100,0.15) 0%, transparent 70%)',
            filter: 'blur(40px)',
          }}
        />
      </div>

      <div
        className="relative w-full max-w-md rounded-2xl border border-[color:var(--border-accent)]/30 bg-[color:var(--bg-elevated)]/90 p-6 sm:p-8 shadow-[0_12px_40px_rgba(0,0,0,0.4)] backdrop-blur-xl animate-scale-up"
        style={{
          boxShadow: '0 20px 50px rgba(164, 120, 100, 0.05), inset 0 0 0 1px rgba(255, 255, 255, 0.03)',
        }}
      >
        {/* Header Block */}
        <div className="flex flex-col gap-1 border-b border-[color:var(--border-default)]/60 pb-4 mb-5">
          <span className="text-[9px] font-mono font-bold tracking-[0.25em] text-[color:var(--accent)] uppercase">
            Personalization
          </span>
          <h2 className="text-lg font-extrabold tracking-tight text-[color:var(--text-primary)]">
            Identify Session Operator
          </h2>
          <p className="text-[11px] font-mono text-[color:var(--text-secondary)] leading-relaxed mt-0.5">
            Please register your actual name to customize your VoiceBridge workspace and sync dynamic pipelines.
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-500/20 bg-red-500/5 p-3 text-[10px] font-mono text-red-400">
            ● {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <label
              htmlFor="modalNameInput"
              className="text-[9px] font-mono font-bold uppercase tracking-wider text-[color:var(--text-secondary)]"
            >
              Your Name
            </label>
            <input
              id="modalNameInput"
              type="text"
              required
              autoFocus
              maxLength={24}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="e.g. Dashaan"
              className="w-full rounded-lg border border-[color:var(--border-default)] bg-[color:var(--bg-primary)] px-4 py-3 font-mono text-sm text-[color:var(--text-primary)] outline-none focus:border-[color:var(--accent)] transition-all placeholder:text-[color:var(--text-muted)]/60"
            />
          </div>

          <div className="flex flex-col gap-2 pt-2">
            <button
              type="submit"
              disabled={saving || !nameInput.trim()}
              className="btn-primary w-full py-3 rounded-lg text-xs font-mono font-bold tracking-widest uppercase disabled:opacity-40 disabled:cursor-not-allowed h-11 flex items-center justify-center transition-all duration-200"
            >
              {saving ? (
                <span className="flex items-center gap-2">
                  <svg className="h-3 w-3 text-white animate-spin" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <circle className="opacity-20" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-80" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Initializing...
                </span>
              ) : (
                'Confirm Identity'
              )}
            </button>
          </div>
        </form>

        {/* Dynamic Security Badge */}
        <div className="mt-5 text-center font-mono text-[8px] tracking-[0.2em] uppercase text-[color:var(--text-muted)] flex items-center justify-center gap-1.5 border-t border-[color:var(--border-default)]/40 pt-4">
          <svg width="8" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="text-[color:var(--accent)]">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          Encrypted Connection · VoiceBridge Cloud Sec
        </div>
      </div>
    </div>
  );
}
