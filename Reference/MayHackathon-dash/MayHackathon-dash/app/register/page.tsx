'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import ThemeToggleCompact from '@/components/ThemeToggleCompact';

type Status =
  | { kind: 'idle' }
  | { kind: 'submitting' }
  | { kind: 'check_email' }
  | { kind: 'error'; message: string };

function RegisterForm() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!email || !password) return;
    if (password.length < 6) {
      setStatus({
        kind: 'error',
        message: 'Password must be at least 6 characters.',
      });
      return;
    }
    if (password !== confirm) {
      setStatus({
        kind: 'error',
        message: 'Passwords do not match.',
      });
      return;
    }

    setStatus({ kind: 'submitting' });

    const supabase = createSupabaseBrowserClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    });

    if (error) {
      const lower = error.message.toLowerCase();
      const friendly = lower.includes('already registered')
        ? 'That email is already registered. Sign in instead.'
        : lower.includes('rate limit')
          ? 'Too many sign-up attempts. Wait a minute and try again.'
          : error.message;
      setStatus({ kind: 'error', message: friendly });
      return;
    }

    // With "Confirm email" OFF in Supabase, signUp returns a session
    // immediately and the cookie is set by the browser client. With it ON,
    // session is null and the user has to click the confirmation email
    // before signing in.
    if (!data.session) {
      setStatus({ kind: 'check_email' });
      return;
    }

    router.push('/app/onboarding');
    router.refresh();
  };

  const submitting = status.kind === 'submitting';

  if (status.kind === 'check_email') {
    return (
      <div
        role="status"
        className="rounded-xl border border-emerald-500/25 bg-emerald-950/15 p-4 font-mono text-[11px] leading-relaxed text-emerald-400"
      >
        [confirm pending] account created — check{' '}
        <span className="font-bold text-emerald-300 underline">{email}</span>{' '}
        for the confirmation link, then sign in.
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
            Creating your account…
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

      <label className="flex flex-col gap-2">
        <span className="font-bold uppercase tracking-[0.15em] text-zinc-500">
          Password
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
          Confirm password
        </span>
        <input
          type="password"
          required
          minLength={6}
          autoComplete="new-password"
          disabled={submitting}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="Repeat the password"
          className="glass-input rounded-xl px-4 py-3 placeholder:text-zinc-700 disabled:opacity-60"
          style={{ fontSize: '16px' }}
        />
      </label>

      <button
        type="submit"
        disabled={submitting}
        className="btn-primary mt-2 w-full rounded-xl py-3.5 text-xs font-mono uppercase tracking-widest disabled:cursor-not-allowed disabled:opacity-50"
      >
        {submitting ? 'Creating account…' : 'Create account'}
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

export default function RegisterPage() {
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
          href="/"
          className="flex items-center gap-1.5 self-start font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-500 transition-colors hover:text-[color:var(--accent-text)]"
        >
          <span>←</span> back to home
        </Link>

        <div className="relative overflow-hidden rounded-2xl border border-[color:var(--border-default)] bg-[color:var(--bg-elevated)] p-6 sm:p-8">
          <div className="absolute left-0 top-0 h-px w-full bg-gradient-to-r from-transparent via-[color:var(--accent)]/50 to-transparent" />

          <header className="mb-6 flex flex-col gap-1.5">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-[color:var(--accent-text)]">
              VoiceBridge //
            </span>
            <h1 className="text-2xl font-extrabold tracking-[-0.04em] text-[color:var(--text-primary)] sm:text-3xl">
              Create your <span className="gradient-text">account</span>
            </h1>
            <p className="font-mono text-xs text-zinc-500">
              Email and password — no confirmation needed for the demo.
            </p>
          </header>

          <RegisterForm />
        </div>

        <p className="text-center font-mono text-xs text-zinc-500">
          Already have an account?{' '}
          <Link
            href="/login"
            className="font-bold text-[color:var(--accent-text)] underline underline-offset-4 hover:text-[color:var(--accent)]"
          >
            Sign in
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
