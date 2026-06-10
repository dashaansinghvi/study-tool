'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import ThemeToggleCompact from '@/components/ThemeToggleCompact';

type Status =
  | { kind: 'idle' }
  | { kind: 'submitting' }
  | { kind: 'done' }
  | { kind: 'error'; message: string };

function UpdatePasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [hasSession, setHasSession] = useState<boolean | null>(null);

  // A recovery click lands here via /auth/callback?next=/update-password,
  // which exchanges the code for a session cookie before redirecting. If
  // someone hits /update-password directly without that flow, there will
  // be no session — surface a clear message instead of failing silently.
  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    let cancelled = false;
    async function checkSession() {
      const { data } = await supabase.auth.getUser();
      if (cancelled) return;
      setHasSession(Boolean(data?.user));
    }
    void checkSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!password) return;
    if (password.length < 6) {
      setStatus({
        kind: 'error',
        message: 'Password must be at least 6 characters.',
      });
      return;
    }
    if (password !== confirm) {
      setStatus({ kind: 'error', message: 'Passwords do not match.' });
      return;
    }

    setStatus({ kind: 'submitting' });
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      const lower = error.message.toLowerCase();
      const friendly = lower.includes('auth session missing')
        ? 'Recovery link expired or never opened. Request a new reset email.'
        : lower.includes('same as the old')
          ? 'New password must be different from the previous one.'
          : error.message;
      setStatus({ kind: 'error', message: friendly });
      return;
    }

    setStatus({ kind: 'done' });
    // Already signed in — bounce into the app shortly after the success
    // message renders, so the user lands somewhere they can do work.
    window.setTimeout(() => {
      router.push('/app/record');
      router.refresh();
    }, 1200);
  };

  const submitting = status.kind === 'submitting';

  if (status.kind === 'done') {
    return (
      <div className="flex flex-col gap-4">
        <div
          role="status"
          className="rounded-xl border border-emerald-500/25 bg-emerald-950/15 p-4 font-mono text-[11px] leading-relaxed text-emerald-400"
        >
          [password updated] redirecting you into VoiceBridge…
        </div>
        <Link
          href="/app/record"
          className="self-start font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-[color:var(--accent-text)] underline-offset-4 hover:underline"
        >
          Go to app →
        </Link>
      </div>
    );
  }

  if (hasSession === false) {
    return (
      <div className="flex flex-col gap-4">
        <div
          role="alert"
          className="rounded-xl border border-red-500/25 bg-red-950/15 p-4 font-mono text-[11px] leading-relaxed text-red-400"
        >
          [no recovery session] open the reset link from your email on this
          device, then try again. If the link expired, request a new one.
        </div>
        <Link
          href="/reset-password"
          className="self-start font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-[color:var(--accent-text)] underline-offset-4 hover:underline"
        >
          Request new reset link →
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="relative flex flex-col gap-4 font-mono text-xs"
    >
      {submitting && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-xl bg-[color:var(--background)]/65 backdrop-blur-sm">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[color:var(--accent)] border-t-transparent" />
          <span className="animate-pulse font-mono text-[9px] uppercase tracking-widest text-[color:var(--accent-text)]">
            Updating password…
          </span>
        </div>
      )}

      <label className="flex flex-col gap-2">
        <span className="font-bold uppercase tracking-[0.15em] text-zinc-500">
          New password
        </span>
        <input
          type="password"
          required
          minLength={6}
          autoComplete="new-password"
          disabled={submitting}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="At least 6 characters"
          className="glass-input rounded-xl px-4 py-3 placeholder:text-zinc-700 disabled:opacity-60"
          style={{ fontSize: '16px' }}
        />
      </label>

      <label className="flex flex-col gap-2">
        <span className="font-bold uppercase tracking-[0.15em] text-zinc-500">
          Confirm new password
        </span>
        <input
          type="password"
          required
          minLength={6}
          autoComplete="new-password"
          disabled={submitting}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="Repeat the new password"
          className="glass-input rounded-xl px-4 py-3 placeholder:text-zinc-700 disabled:opacity-60"
          style={{ fontSize: '16px' }}
        />
      </label>

      <button
        type="submit"
        disabled={submitting || hasSession === null}
        className="btn-primary mt-2 w-full rounded-xl py-3.5 text-xs font-mono uppercase tracking-widest disabled:cursor-not-allowed disabled:opacity-50"
      >
        {submitting ? 'Updating…' : 'Update password'}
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

export default function UpdatePasswordPage() {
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
              Set a new <span className="gradient-text">password</span>
            </h1>
            <p className="font-mono text-xs text-zinc-500">
              Choose a new password for your VoiceBridge account.
            </p>
          </header>

          <UpdatePasswordForm />
        </div>
      </div>
    </div>
  );
}
