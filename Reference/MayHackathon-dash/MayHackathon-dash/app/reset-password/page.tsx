'use client';

import { useState } from 'react';
import Link from 'next/link';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import ThemeToggleCompact from '@/components/ThemeToggleCompact';

type Status =
  | { kind: 'idle' }
  | { kind: 'submitting' }
  | { kind: 'sent' }
  | { kind: 'error'; message: string };

function ResetPasswordForm() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;
    setStatus({ kind: 'submitting' });

    const supabase = createSupabaseBrowserClient();
    // window.location.origin keeps the redirect on the current deployment —
    // localhost in dev, https://www.voicebridgeai.xyz in production — so the
    // recovery link drops the user back on /auth/callback?next=/update-password
    // for the same site.
    const redirectTo = `${window.location.origin}/auth/callback?next=/update-password`;
    const { error } = await supabase.auth.resetPasswordForEmail(trimmed, {
      redirectTo,
    });

    if (error) {
      const lower = error.message.toLowerCase();
      const friendly = lower.includes('rate limit')
        ? 'Too many reset requests. Wait a minute and try again.'
        : error.message;
      setStatus({ kind: 'error', message: friendly });
      return;
    }

    setStatus({ kind: 'sent' });
  };

  const submitting = status.kind === 'submitting';

  if (status.kind === 'sent') {
    return (
      <div className="flex flex-col gap-4">
        <div
          role="status"
          className="rounded-xl border border-emerald-500/25 bg-emerald-950/15 p-4 font-mono text-[11px] leading-relaxed text-emerald-400"
        >
          [reset sent] check your email for a password reset link. Open the
          link on this device — it signs you in and drops you on the
          new-password form.
        </div>
        <Link
          href="/login"
          className="self-start font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-500 transition-colors hover:text-[color:var(--accent-text)]"
        >
          ← back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="relative flex flex-col gap-5 font-mono text-xs"
    >
      {submitting && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-xl bg-[color:var(--background)]/65 backdrop-blur-sm">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[color:var(--accent)] border-t-transparent" />
          <span className="animate-pulse font-mono text-[9px] uppercase tracking-widest text-[color:var(--accent-text)]">
            Sending reset link…
          </span>
        </div>
      )}

      <label className="flex flex-col gap-2">
        <span className="font-bold uppercase tracking-[0.15em] text-zinc-500">
          Email
        </span>
        <input
          type="email"
          required
          autoComplete="email"
          disabled={submitting}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@workspace.com"
          className="glass-input rounded-xl px-4 py-3 placeholder:text-zinc-700 disabled:opacity-60"
          style={{ fontSize: '16px' }}
        />
      </label>

      <button
        type="submit"
        disabled={submitting}
        className="btn-primary mt-2 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-xs font-mono uppercase tracking-widest disabled:cursor-not-allowed disabled:opacity-50"
      >
        {submitting ? 'Sending…' : 'Send reset link'}
      </button>

      {status.kind === 'error' && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/25 bg-red-950/15 p-4 text-[11px] leading-relaxed text-red-400"
        >
          {status.message}
        </div>
      )}
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="relative flex min-h-screen flex-1 flex-col items-center justify-center overflow-hidden bg-transparent px-5 py-12 text-[color:var(--foreground)]">
      <ThemeToggleCompact />

      <div
        className="pointer-events-none absolute inset-0 overflow-hidden"
        aria-hidden="true"
      >
        <div
          className="absolute left-1/2 top-1/3 h-80 w-80 -translate-x-1/2 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(164,120,100,0.1) 0%, transparent 70%)',
          }}
        />
      </div>

      <div className="relative z-10 flex w-full max-w-md flex-col gap-5 fade-in-up">
        <Link
          href="/login"
          className="flex items-center gap-1.5 self-start font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-500 transition-colors hover:text-[color:var(--accent-text)]"
        >
          <span>←</span> back to sign in
        </Link>

        <div className="relative overflow-hidden rounded-2xl border border-[color:var(--border-default)] bg-[color:var(--bg-elevated)] p-6 sm:p-8">
          <div className="absolute left-0 top-0 h-px w-full bg-gradient-to-r from-transparent via-[color:var(--accent)]/50 to-transparent" />

          <header className="mb-6 flex flex-col gap-1.5">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-[color:var(--accent-text)]">
              VoiceBridge //
            </span>
            <h1 className="text-2xl font-extrabold tracking-[-0.04em] text-[color:var(--text-primary)] sm:text-3xl">
              Reset your <span className="gradient-text">password</span>
            </h1>
            <p className="font-mono text-xs text-zinc-500">
              Enter the email you use for VoiceBridge. We&apos;ll send a link
              to set a new password.
            </p>
          </header>

          <ResetPasswordForm />
        </div>

        <p className="text-center font-mono text-xs text-zinc-500">
          Remembered it?{' '}
          <Link
            href="/login"
            className="font-bold text-[color:var(--accent-text)] underline underline-offset-4 hover:text-[color:var(--accent)]"
          >
            Back to sign in
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
