'use client';

import Link from 'next/link';

export default function MarketingFooter() {
  return (
    <footer className="border-t border-[color:var(--border-default)] pt-12 pb-8 mt-12 font-mono text-[10px] text-stone-600 dark:text-zinc-500">
      <div className="mx-auto max-w-6xl px-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-10">
          <div>
            <h5 className="text-[10px] font-bold uppercase tracking-[0.18em] text-[color:var(--text-primary)] mb-3">Product</h5>
            <ul className="flex flex-col gap-2">
              <li><Link href="/how-it-works" className="hover:text-[color:var(--accent)] transition-colors">How it works</Link></li>
              <li><Link href="/compare" className="hover:text-[color:var(--accent)] transition-colors">Compare</Link></li>
              <li><Link href="/pricing" className="hover:text-[color:var(--accent)] transition-colors">Pricing</Link></li>
              <li><Link href="/faq" className="hover:text-[color:var(--accent)] transition-colors">FAQ</Link></li>
            </ul>
          </div>
          <div>
            <h5 className="text-[10px] font-bold uppercase tracking-[0.18em] text-[color:var(--text-primary)] mb-3">Destinations</h5>
            <ul className="flex flex-col gap-2">
              <li><span className="text-[color:var(--text-muted)]">● Notion (Live)</span></li>
              <li><span className="text-[color:var(--text-muted)]">Google Docs (Soon)</span></li>
              <li><span className="text-[color:var(--text-muted)]">OneNote (Soon)</span></li>
              <li><span className="text-[color:var(--text-muted)]">Obsidian (Soon)</span></li>
            </ul>
          </div>
          <div>
            <h5 className="text-[10px] font-bold uppercase tracking-[0.18em] text-[color:var(--text-primary)] mb-3">Auth</h5>
            <ul className="flex flex-col gap-2">
              <li><Link href="/login" className="hover:text-[color:var(--accent)] transition-colors">Connect Workspace</Link></li>
              <li><Link href="/register" className="hover:text-[color:var(--accent)] transition-colors">Create Account</Link></li>
              <li><Link href="/waitlist" className="hover:text-[color:var(--accent)] transition-colors">Waitlist</Link></li>
            </ul>
          </div>
          <div>
            <h5 className="text-[10px] font-bold uppercase tracking-[0.18em] text-[color:var(--text-primary)] mb-3">Developer</h5>
            <p className="text-[9px] leading-relaxed text-[color:var(--text-muted)]">
              Built for the TETR AI voice startup hackathon.
              Obsidian Technical Grid v1.0.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap justify-between gap-3 text-[9px] uppercase tracking-widest border-t border-[color:var(--border-default)] pt-6 text-stone-600 dark:text-zinc-500">
          <span>VoiceBridge // Spoken Thought to Database</span>
          <span>© 2026 VoiceBridge · All rights reserved</span>
        </div>
      </div>
    </footer>
  );
}
