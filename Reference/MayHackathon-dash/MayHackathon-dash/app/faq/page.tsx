'use client';

import { useState } from 'react';
import Link from 'next/link';
import MarketingHeader from '@/components/MarketingHeader';
import MarketingFooter from '@/components/MarketingFooter';

export default function FAQPage() {
  const [searchQuery, setSearchQuery] = useState('');

  const faqs = [
    {
      q: 'Do you store my recordings?',
      a: 'Transcripts and metadata are stored securely so you can search and edit your notes. Raw audio is deleted immediately after transcription, unless you explicitly opt into the 7-day audio history log (Pro only). We never sell or share your data.',
    },
    {
      q: "Isn't this just Notion AI?",
      a: "Notion AI summarizes the page you are already on, but it does not know where to route your thoughts. VoiceBridge reads your database schema, classifies your intent, and routes the note into the correct database (e.g. Tasks vs. Journals) dynamically.",
    },
    {
      q: "Aren't you just a Notion tool?",
      a: 'Notion is the first integration, but the codebase has been designed with a multi-destination adapter from day one. Adapters for Google Docs, OneNote, and Obsidian are already in development and prioritised by demand.',
    },
    {
      q: 'How does it know which database to use?',
      a: 'You map your databases once during connect — a 2-minute, no-code configuration. Gemini classifies each voice note based on intent and routes it to the correct mapped target, equipped with a 10-second undo safe window.',
    },
    {
      q: 'Is there a mobile app?',
      a: 'The web application is fully responsive and optimised for mobile Safari and Chrome. You can record directly on your phone and route to Notion in seconds. A native iOS app is on our future product roadmap.',
    },
    {
      q: "What if I don't use Notion?",
      a: 'Currently, the MVP requires Notion to operate. If you use Google Docs, OneNote, or Obsidian, please join our waitlist so we can notify you as soon as the respective adapters launch.',
    },
  ];

  const filteredFaqs = faqs.filter(
    (faq) =>
      faq.q.toLowerCase().includes(searchQuery.toLowerCase()) ||
      faq.a.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="landing-shell min-h-screen flex flex-col text-foreground relative overflow-hidden">
      <div className="hero-glow hero-glow-1" aria-hidden="true" />
      <div className="hero-glow hero-glow-2" aria-hidden="true" />

      <MarketingHeader />

      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col gap-12 px-5 py-10 sm:py-16 sm:px-10">
        
        {/* Title */}
        <section className="flex flex-col gap-8 text-center items-center">
          <div className="status-pill status-pill-active fade-in-up">
            <span className="status-dot" />
            <span className="text-[9px] font-bold tracking-[0.2em]">VoiceBridge // FAQ Support</span>
          </div>

          <h1 className="text-balance max-w-2xl text-4xl font-extrabold leading-[1.05] tracking-[-0.04em] sm:text-5xl md:text-6xl fade-in-up delay-100 text-stone-950 dark:text-white">
            Common questions{' '}
            <span className="gradient-text">
              answered clearly.
            </span>
          </h1>

          <p className="max-w-md text-balance text-sm leading-relaxed fade-in-up delay-150 text-stone-700 dark:text-zinc-400">
            Everything you need to know about security, schemas, integrations, and billing.
          </p>
        </section>

        {/* Live Search Input */}
        <section className="max-w-md mx-auto w-full fade-in-up delay-200">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search questions or topics..."
            className="glass-input w-full px-5 py-3 text-sm placeholder:text-zinc-500 rounded-xl"
          />
        </section>

        {/* FAQ Accordion List */}
        <section className="max-w-2xl mx-auto w-full flex flex-col gap-4 fade-in-up delay-250 min-h-[300px]">
          {filteredFaqs.length > 0 ? (
            filteredFaqs.map((faq, idx) => (
              <details
                key={idx}
                className="bg-[color:var(--bg-elevated)] border border-[color:var(--border-default)] rounded-xl p-4 sm:p-5 group [&_summary::-webkit-details-marker]:hidden transition-all duration-300"
              >
                <summary className="flex justify-between items-center font-bold text-sm sm:text-base text-stone-950 dark:text-white cursor-pointer select-none">
                  {faq.q}
                  <span className="text-lg font-mono text-[color:var(--accent)] group-open:rotate-45 transition-transform duration-200">
                    +
                  </span>
                </summary>
                <p className="text-xs sm:text-sm text-stone-600 dark:text-zinc-400 leading-relaxed mt-3 pt-3 border-t border-[color:var(--border-default)]">
                  {faq.a}
                </p>
              </details>
            ))
          ) : (
            <div className="text-center py-12 text-zinc-500 font-mono text-xs">
              No matching questions found. Try another search term.
            </div>
          )}
        </section>

        {/* CTA Banner */}
        <section className="bg-[color:var(--bg-elevated)] text-[color:var(--text-primary)] rounded-xl p-8 sm:p-12 text-center border border-[color:var(--border-default)] fade-in-up delay-300">
          <h3 className="text-xl font-bold text-[color:var(--text-primary)] mb-3">Still have a question?</h3>
          <p className="text-xs text-[color:var(--text-secondary)] max-w-sm mx-auto mb-6">
            We are always here to help you design the perfect capture flow for your Notion workspace.
          </p>
          <div className="flex gap-4 justify-center">
            <Link
              href="/register"
              className="btn-primary px-8 py-3 text-xs font-mono uppercase tracking-widest text-center flex items-center justify-center"
            >
              Start Free
            </Link>
            <Link
              href="/waitlist"
              className="btn-secondary px-8 py-3 text-xs font-mono uppercase tracking-widest text-center flex items-center justify-center"
            >
              Join Waitlist
            </Link>
          </div>
        </section>

      </main>

      <MarketingFooter />
    </div>
  );
}
