'use client';

import { Suspense, useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { useTheme } from '@/components/ThemeProvider';
import MobileInstallInstructions from '@/components/MobileInstallInstructions';
import MarketingHeader from '@/components/MarketingHeader';
import MarketingFooter from '@/components/MarketingFooter';

type FormStatus =
  | { state: 'idle' }
  | { state: 'submitting' }
  | { state: 'sent'; email: string }
  | { state: 'error'; message: string };

function AuthErrorBanner() {
  const params = useSearchParams();
  if (params.get('error') !== 'auth_callback_failed') return null;
  return (
    <div
      role="alert"
      className="border border-red-500/25 bg-red-950/20 px-4 py-3 text-xs font-mono text-red-300 uppercase tracking-wider rounded-md fade-in-up"
    >
      [auth error] sign-in link expired or invalid. request a new link below.
    </div>
  );
}

function MagicLinkFallback() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<FormStatus>({ state: 'idle' });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!email) return;
    setStatus({ state: 'submitting' });
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) {
      setStatus({ state: 'error', message: error.message });
      return;
    }
    setStatus({ state: 'sent', email });
  };

  if (status.state === 'sent') {
    return (
      <div
        role="status"
        className="rounded-md border border-emerald-500/25 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/15 dark:text-emerald-300 px-4 py-3 text-xs font-mono"
      >
        [link sent] check <span className="font-bold underline">{status.email}</span>{' '}
        for your sign-in link.
      </div>
    );
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
        <input
          type="email"
          required
          disabled={status.state === 'submitting'}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@workspace.com"
          className="glass-input flex-1 px-4 py-2.5 text-sm placeholder:text-zinc-600 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={status.state === 'submitting' || !email}
          className="btn-secondary px-6 py-2.5 text-xs font-mono uppercase tracking-wider disabled:cursor-not-allowed disabled:opacity-50"
        >
          {status.state === 'submitting' ? 'Sending…' : 'Send link'}
        </button>
      </form>
      {status.state === 'error' && (
        <div
          role="alert"
          className="rounded-md border border-red-500/25 bg-red-50 text-red-800 dark:bg-red-950/15 dark:text-red-300 px-4 py-3 text-xs font-mono"
        >
          [error]: {status.message}
        </div>
      )}
    </>
  );
}

function LivePreviewWidget() {
  const [activeStep, setActiveStep] = useState(0);
  const [logs, setLogs] = useState<string[]>([
    'SYSTEM: Initializing VoiceBridge intake…',
    'MIC_STREAM: Awaiting audio payload…',
  ]);

  useEffect(() => {
    const id = setInterval(() => {
      setActiveStep((prev) => {
        const next = (prev + 1) % 3;
        if (next === 0) {
          setLogs([
            'SYSTEM: Initializing VoiceBridge intake…',
            'MIC_STREAM: Capturing raw audio buffer (48kHz)…',
            'MIC_STREAM: Listening live…',
          ]);
        } else if (next === 1) {
          setLogs((cur) => [
            ...cur,
            'AI: Analyzing voice note transcript…',
            'AI: Extracting action items and structure…',
            'AI: Structured payload ready.',
          ]);
        } else {
          setLogs((cur) => [
            ...cur,
            'NOTION: Verifying workspace destination…',
            'NOTION: Exporting note to your destination…',
            'SYSTEM: Pipeline sync complete.',
          ]);
        }
        return next;
      });
    }, 4500);
    return () => clearInterval(id);
  }, []);

  const steps = [
    { label: '01_AUDIO_CAPTURE', icon: '🎙️', action: 'CAPTURING' },
    { label: '02_AI_REFINEMENT', icon: '🧠', action: 'PROCESSING' },
    { label: '03_PIPELINE_EXPORT', icon: '🔌', action: 'TRANSMITTED' },
  ];

  return (
    <div className="w-full bg-[color:var(--bg-elevated)] border border-[color:var(--border-default)] p-4 flex flex-col gap-3 text-[color:var(--text-secondary)] font-mono text-xs select-none relative overflow-hidden rounded-xl">
      <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-xl">
        <div
          className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[color:var(--accent)]/40 to-transparent"
          style={{ animation: 'scan 3s ease-in-out infinite' }}
        />
      </div>
      <div className="absolute top-0 right-0 w-12 h-12 border-t border-r border-[color:var(--accent)]/25 pointer-events-none rounded-tr-xl" />
      <div className="absolute bottom-0 left-0 w-8 h-8 border-b border-l border-[color:var(--accent)]/15 pointer-events-none rounded-bl-xl" />

      <div className="flex items-center justify-between border-b border-[color:var(--border-default)] pb-3">
        <div className="flex items-center gap-2">
          <div className="flex gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-red-500/60" />
            <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/60" />
            <div className="w-2.5 h-2.5 rounded-full bg-green-500/60" />
          </div>
          <span className="text-[10px] tracking-[0.18em] text-zinc-500 dark:text-zinc-400 uppercase font-bold">
            VB_STREAM_CONSOLE v0.1
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 bg-emerald-500/80 animate-ping rounded-full" />
          <span className="text-[9px] uppercase tracking-wider text-emerald-600 dark:text-emerald-400 font-bold">Active</span>
        </div>
      </div>

      {steps.map((step, i) => (
        <div
          key={step.label}
          className={`p-2.5 border transition-all duration-500 rounded-lg ${
            activeStep === i
              ? 'border-[color:var(--accent)]/35 bg-[color:var(--accent-glow)]'
              : 'border-[color:var(--border-default)] opacity-40'
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-2">
              <span className="text-sm">{step.icon}</span>
              <span className="text-[9px] uppercase tracking-wider text-[color:var(--accent-text)] font-bold">
                {step.label}
              </span>
            </div>
            {activeStep === i && (
              <span className="text-[9px] uppercase border border-emerald-500/30 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-300 font-bold rounded px-1.5 py-0.5">
                {step.action}
              </span>
            )}
          </div>
          {activeStep === i && (
            <div className="flex items-center gap-0.5 h-3 mt-1">
              {[...Array(12)].map((_, b) => (
                <div
                  key={b}
                  className="w-0.5 rounded-full bg-[color:var(--accent)]"
                  style={{
                    height: `${4 + ((b * 7) % 8)}px`,
                    animation: `soundwave ${0.8 + (b % 5) * 0.15}s ease-in-out ${b * 0.08}s infinite alternate`,
                  }}
                />
              ))}
            </div>
          )}
        </div>
      ))}

      <div className="bg-[color:var(--bg-primary)] border border-[color:var(--border-default)] p-2.5 text-[10px] text-[color:var(--text-secondary)] font-mono h-24 overflow-y-auto flex flex-col gap-1 select-text rounded">
        {logs.map((log, idx) => (
          <div key={idx} className="leading-normal whitespace-pre-wrap fade-in">
            <span className="text-[color:var(--accent-text)] font-bold">&gt;</span> {log}
          </div>
        ))}
        <span className="text-[color:var(--accent)] animate-blink">█</span>
      </div>
    </div>
  );
}

function IntegrationPill({ name, status }: { name: string; status: 'live' | 'coming' }) {
  const isLive = status === 'live';
  return (
    <div
      className={`feature-card flex items-center justify-between gap-3 px-4 py-3 ${
        isLive ? '' : 'opacity-70'
      }`}
    >
      {/* Cards are near-white in light mode; default text colour must be
          dark and only flip to light in dark mode. */}
      <span className="text-sm font-semibold tracking-tight text-stone-950 dark:text-white">
        {name}
      </span>
      <span
        className={`text-[9px] font-mono uppercase tracking-widest px-2 py-0.5 rounded ${
          isLive
            ? 'border border-emerald-500/40 bg-emerald-100 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-300'
            : 'border border-[color:var(--border-default)] bg-[color:var(--bg-subtle)] text-stone-600 dark:text-zinc-400'
        }`}
      >
        {isLive ? 'Live' : 'Soon'}
      </span>
    </div>
  );
}

function StageCard({
  stage,
  icon,
  title,
  description,
  delay,
}: {
  stage: string;
  icon: string;
  title: string;
  description: string;
  delay: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setVisible(true); observer.disconnect(); } },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`feature-card flex-shrink-0 w-72 sm:w-auto transition-all duration-700 gpu-layer ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
      }`}
      style={{ transitionDelay: visible ? delay : '0ms' }}
    >
      <div className="flex items-center gap-3 mb-4">
        <div className="step-badge">{stage.split('_')[1]}</div>
        <span className="font-mono text-[9px] font-bold text-[color:var(--accent-text)] tracking-[0.2em]">
          {stage}
        </span>
      </div>
      <div className="text-3xl mb-3">{icon}</div>
      <h3 className="mb-2 font-bold text-base font-sans tracking-tight text-stone-950 dark:text-white">
        {title}
      </h3>
      <p className="leading-relaxed text-xs text-stone-600 dark:text-zinc-400">
        {description}
      </p>
      <div className="mt-4 h-px bg-gradient-to-r from-[color:var(--accent)]/30 to-transparent" />
    </div>
  );
}

export default function LandingPage() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  const isDark = theme === 'dark';

  return (
    <div className="landing-shell min-h-screen flex flex-col text-foreground relative overflow-hidden">
      <div className="hero-glow hero-glow-1" aria-hidden="true" />
      <div className="hero-glow hero-glow-2" aria-hidden="true" />

      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {[...Array(12)].map((_, i) => (
          <div
            key={i}
            className="particle"
            style={
              {
                width: `${1 + (i % 4)}px`,
                height: `${1 + (i % 4)}px`,
                left: `${8 + i * 7.5}%`,
                top: `${15 + ((i * 17) % 55)}%`,
                opacity: 0.4 + (i % 3) * 0.15,
                '--duration': `${2.5 + (i % 5) * 0.7}s`,
                '--delay': `${i * 0.35}s`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      <MarketingHeader />

      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col gap-12 px-5 py-10 sm:py-16 sm:px-10">
        {/* Hero */}
        <section className="flex flex-col gap-10 lg:grid lg:grid-cols-12 lg:gap-12 lg:items-center">
          <div className="lg:col-span-7 flex flex-col gap-5 items-center text-center lg:items-start lg:text-left">
            <div className="status-pill status-pill-active fade-in-up">
              <span className="status-dot" />
              <span className="text-[9px] font-bold tracking-[0.2em]">VoiceBridge // System Active</span>
            </div>

            <h1 className="responsive-hero-title text-balance max-w-2xl text-4xl font-extrabold leading-[1.05] tracking-[-0.04em] sm:text-5xl md:text-6xl fade-in-up delay-100 text-stone-950 dark:text-white">
              Talk it out.{' '}
              <span className="gradient-text">
                Ship clean notes.
              </span>
            </h1>

            <p className="max-w-md text-balance text-sm leading-relaxed fade-in-up delay-150 text-stone-700 dark:text-zinc-400">
              VoiceBridge turns spoken context into structured notes and sends
              them to Notion automatically. Our AI extracts the title, summary, tasks, 
              and key points instantly.
            </p>

            <div className="waveform mt-1 justify-center lg:justify-start fade-in-up delay-200">
              {[10, 18, 12, 24, 8, 20, 14, 10, 18, 6, 16].map((h, i) => (
                <div
                  key={i}
                  className="waveform-bar"
                  style={{ animationDelay: `${i * 0.1}s`, height: `${h}px` }}
                />
              ))}
            </div>

            <div className="w-full flex flex-col sm:flex-row gap-3 mt-2 fade-in-up delay-250">
              <Link
                href="/register"
                className="btn-primary flex items-center justify-center flex-1 sm:flex-none px-8 py-3.5 text-xs font-mono uppercase tracking-widest text-center sm:min-w-[180px]"
              >
                Start free
              </Link>
              <Link
                href="/app/record"
                className="btn-secondary flex items-center justify-center flex-1 sm:flex-none px-8 py-3.5 text-xs font-mono uppercase tracking-widest text-center sm:min-w-[180px]"
              >
                Open app
              </Link>
            </div>

            <div className="flex items-center gap-4 fade-in-up delay-300">
              <div className="flex -space-x-1">
                {['#A47864', '#E9D0C2', '#8a6551', '#c4956e', '#d4b59e'].map((c, i) => (
                  <div
                    key={i}
                    className="w-6 h-6 rounded-full border-2 border-[color:var(--background)]"
                    style={{ background: c }}
                  />
                ))}
              </div>
              <p className="text-[10px] font-mono text-stone-700 dark:text-zinc-500">
                <span className="text-[color:var(--accent-text)] font-bold">
                  Notion live today. Free 2-min trial.
                </span>{' '}
                Pro plan just $12/month.
              </p>
            </div>
          </div>

          {/* Right console — desktop only */}
          <div className="hidden lg:flex lg:col-span-5 justify-center fade-in-up delay-200">
            <LivePreviewWidget />
          </div>
        </section>

        {/* Mobile console */}
        <section className="lg:hidden fade-in-up delay-300">
          <LivePreviewWidget />
        </section>

        <Suspense fallback={null}>
          <AuthErrorBanner />
        </Suspense>

        {/* Minimal Mobile/Tablet Install Guide */}
        <MobileInstallInstructions />

        {/* Integration roadmap strip */}
        <section className="border-y border-[color:var(--border-default)] py-6 flex flex-wrap gap-4 justify-around items-center text-[10px] font-mono uppercase tracking-widest text-[color:var(--text-secondary)]">
          <span className="text-[color:var(--accent-text)] font-bold">● Notion · live today</span>
          <span className="opacity-60">Google Docs · soon</span>
          <span className="opacity-60">OneNote · soon</span>
          <span className="opacity-60">Obsidian · soon</span>
        </section>

        {/* Feature Overview Grid */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch pt-6">
          <div className="feature-card flex flex-col gap-3 rounded-xl justify-between">
            <div className="flex flex-col gap-2">
              <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-[color:var(--accent-text)] font-bold">Concept</span>
              <h3 className="text-lg font-bold text-stone-950 dark:text-white">You built your second brain. We connect your voice.</h3>
              <p className="text-xs text-stone-600 dark:text-zinc-400 leading-relaxed">
                Capture used to cost you 90 seconds. Find the right database, title the page, tag it, type it. 
                With VoiceBridge, simply speak once — our engine maps intent, structures tags, and saves it instantly.
              </p>
            </div>
            <Link href="/how-it-works" className="text-xs font-mono font-bold text-[color:var(--accent)] hover:underline mt-4 inline-flex items-center gap-1">
              Learn how it works →
            </Link>
          </div>

          <div className="feature-card flex flex-col gap-3 rounded-xl justify-between">
            <div className="flex flex-col gap-2">
              <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-[color:var(--accent-text)] font-bold">Capability</span>
              <h3 className="text-lg font-bold text-stone-950 dark:text-white">Schema-aware routing like no other.</h3>
              <p className="text-xs text-stone-600 dark:text-zinc-400 leading-relaxed">
                Unlike simple transcription silos, VoiceBridge connects straight to your existing Notion structure. 
                Reads your database schemas and routes items based on your spoken keywords dynamically.
              </p>
            </div>
            <Link href="/compare" className="text-xs font-mono font-bold text-[color:var(--accent)] hover:underline mt-4 inline-flex items-center gap-1">
              View comparison map →
            </Link>
          </div>
        </section>

        <MarketingFooter />
      </main>
    </div>
  );
}
