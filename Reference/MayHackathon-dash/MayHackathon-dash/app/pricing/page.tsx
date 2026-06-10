'use client';

import Link from 'next/link';
import MarketingHeader from '@/components/MarketingHeader';
import MarketingFooter from '@/components/MarketingFooter';

export default function PricingPage() {
  return (
    <div className="landing-shell min-h-screen flex flex-col text-foreground relative overflow-hidden">
      <div className="hero-glow hero-glow-1" aria-hidden="true" />
      <div className="hero-glow hero-glow-2" aria-hidden="true" />

      <MarketingHeader />

      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-5 py-10 sm:py-16 sm:px-10">
        <section className="flex flex-col gap-8 text-center items-center">
          <div className="status-pill status-pill-active fade-in-up">
            <span className="status-dot" />
            <span className="text-[9px] font-bold tracking-[0.2em]">VoiceBridge // Plans</span>
          </div>

          <h1 className="text-balance max-w-2xl text-4xl font-extrabold leading-[1.05] tracking-[-0.04em] sm:text-5xl md:text-6xl fade-in-up delay-100 text-stone-950 dark:text-white">
            Start free.{' '}
            <span className="gradient-text">
              Upgrade as you grow.
            </span>
          </h1>

          <p className="max-w-md text-balance text-sm leading-relaxed fade-in-up delay-150 text-stone-700 dark:text-zinc-400">
            No credit card required to start. Cancel in one click. Flat-rate pricing without hidden fees.
          </p>
        </section>

        {/* Founders Access Banner */}
        <section className="fade-in-up delay-200">
          <div className="bg-gradient-to-r from-[color:var(--accent-glow-strong)] to-transparent border border-[color:var(--border-accent)] rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row justify-between items-center gap-6">
            <div className="flex flex-col gap-2 text-center sm:text-left">
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[color:var(--accent-text)] font-bold">Special Offer</span>
              <h3 className="text-lg font-bold text-stone-950 dark:text-white">First 100 founders: 3 months of Pro for $19</h3>
              <p className="text-xs text-stone-600 dark:text-zinc-400">Then $12/month locked forever · 47 seats left</p>
            </div>
            <Link
              href="/register"
              className="btn-primary px-8 py-3.5 text-xs font-mono uppercase tracking-widest text-center whitespace-nowrap"
            >
              Claim a seat
            </Link>
          </div>
        </section>

        {/* Pricing Cards Grid */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch fade-in-up delay-250">
          {/* Free Tier */}
          <div className="feature-card flex flex-col gap-6 p-8 h-full rounded-2xl relative">
            <div className="flex flex-col gap-2">
              <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-[color:var(--text-muted)] font-bold">Tier 01</span>
              <h3 className="text-xl font-bold text-stone-950 dark:text-white">Free</h3>
              <div className="flex items-baseline gap-1 mt-2">
                <span className="text-4xl font-extrabold text-stone-950 dark:text-white">$0</span>
                <span className="text-xs font-mono text-zinc-500 uppercase tracking-wider">/ month</span>
              </div>
              <p className="text-xs text-stone-600 dark:text-zinc-400 mt-2">
                Try it on 3 thoughts a day. No card.
              </p>
            </div>
            
            <div className="h-px bg-[color:var(--border-default)]" />

            <ul className="flex flex-col gap-3.5 text-xs text-stone-700 dark:text-zinc-300 flex-1">
              <li className="flex items-center gap-2">
                <span className="text-[color:var(--accent)] font-bold">→</span> 3 voice notes / day
              </li>
              <li className="flex items-center gap-2">
                <span className="text-[color:var(--accent)] font-bold">→</span> 2-minute cap per note
              </li>
              <li className="flex items-center gap-2">
                <span className="text-[color:var(--accent)] font-bold">→</span> 7-day history log
              </li>
              <li className="flex items-center gap-2">
                <span className="text-[color:var(--accent)] font-bold">→</span> Notion routing
              </li>
              <li className="flex items-center gap-2">
                <span className="text-[color:var(--accent)] font-bold">→</span> Schema-aware intent routing
              </li>
            </ul>

            <Link
              href="/register"
              className="btn-secondary w-full py-3 text-xs font-mono uppercase tracking-widest text-center flex items-center justify-center"
            >
              Start Free
            </Link>
          </div>

          {/* Pro Tier (Featured) */}
          <div className="feature-card flex flex-col gap-6 p-8 h-full rounded-2xl border-[color:var(--accent)]/50 bg-[color:var(--accent-glow)] relative shadow-[color:var(--shadow-glow-accent)] scale-100 lg:scale-[1.03]">
            <div className="absolute -top-3.5 right-6 bg-[color:var(--accent)] text-[color:var(--text-inverse)] px-3 py-1 rounded-full text-[9px] font-mono font-bold uppercase tracking-widest">
              Most Popular
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-[color:var(--accent-text)] font-bold">Tier 02</span>
              <h3 className="text-xl font-bold text-stone-950 dark:text-white">Pro</h3>
              <div className="flex items-baseline gap-1 mt-2">
                <span className="text-4xl font-extrabold text-stone-950 dark:text-white">$12</span>
                <span className="text-xs font-mono text-[color:var(--accent-text)] uppercase tracking-wider">/ month</span>
              </div>
              <p className="text-xs text-stone-600 dark:text-zinc-400 mt-2">
                Capture every thought, every day.
              </p>
            </div>
            
            <div className="h-px bg-[color:var(--border-default)]" />

            <ul className="flex flex-col gap-3.5 text-xs text-stone-700 dark:text-zinc-300 flex-1">
              <li className="flex items-center gap-2">
                <span className="text-[color:var(--accent)] font-bold">→</span> 200 minutes of voice / month
              </li>
              <li className="flex items-center gap-2">
                <span className="text-[color:var(--accent)] font-bold">→</span> Unlimited note history
              </li>
              <li className="flex items-center gap-2">
                <span className="text-[color:var(--accent)] font-bold">→</span> Multi-DB intent routing
              </li>
              <li className="flex items-center gap-2">
                <span className="text-[color:var(--accent)] font-bold">→</span> Undo & confidence chip indicator
              </li>
              <li className="flex items-center gap-2">
                <span className="text-[color:var(--accent)] font-bold">→</span> 24/7 priority support
              </li>
            </ul>

            <Link
              href="/register"
              className="btn-primary w-full py-3 text-xs font-mono uppercase tracking-widest text-center flex items-center justify-center"
            >
              Get Pro Now
            </Link>
          </div>

          {/* Founders' Access */}
          <div className="feature-card flex flex-col gap-6 p-8 h-full rounded-2xl relative">
            <div className="flex flex-col gap-2">
              <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-[color:var(--text-muted)] font-bold">Tier 03</span>
              <h3 className="text-xl font-bold text-stone-950 dark:text-white">Founders' Access</h3>
              <div className="flex items-baseline gap-1 mt-2">
                <span className="text-4xl font-extrabold text-stone-950 dark:text-white">$19</span>
                <span className="text-xs font-mono text-zinc-500 uppercase tracking-wider">/ 3 months</span>
              </div>
              <p className="text-xs text-stone-600 dark:text-zinc-400 mt-2">
                Shape the roadmap & get early access.
              </p>
            </div>
            
            <div className="h-px bg-[color:var(--border-default)]" />

            <ul className="flex flex-col gap-3.5 text-xs text-stone-700 dark:text-zinc-300 flex-1">
              <li className="flex items-center gap-2">
                <span className="text-[color:var(--accent)] font-bold">→</span> 3 months of Pro plan included
              </li>
              <li className="flex items-center gap-2">
                <span className="text-[color:var(--accent)] font-bold">→</span> Early Google Docs, OneNote, Obsidian adapters
              </li>
              <li className="flex items-center gap-2">
                <span className="text-[color:var(--accent)] font-bold">→</span> Founders-only Discord access
              </li>
              <li className="flex items-center gap-2">
                <span className="text-[color:var(--accent)] font-bold">→</span> $12/month locked in forever
              </li>
              <li className="flex items-center gap-2">
                <span className="text-[color:var(--accent)] font-bold">→</span> Limited to first 100 users
              </li>
            </ul>

            <Link
              href="/register"
              className="btn-secondary w-full py-3 text-xs font-mono uppercase tracking-widest text-center flex items-center justify-center"
            >
              Become a Founder
            </Link>
          </div>
        </section>

        <section className="text-center mt-6 fade-in-up delay-300">
          <p className="text-[10px] font-mono text-[color:var(--text-muted)] uppercase tracking-widest">
            $96/year (save $48) · No credit card to start free · Cancel Pro in one click · Founders' is one-time, no auto-renew
          </p>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
