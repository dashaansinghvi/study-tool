'use client';

import { useState } from 'react';
import Link from 'next/link';
import MarketingHeader from '@/components/MarketingHeader';
import MarketingFooter from '@/components/MarketingFooter';

export default function ComparePage() {
  const [selectedPoint, setSelectedPoint] = useState<string | null>('voicebridge');

  const competitors = {
    voicebridge: {
      name: 'VoiceBridge',
      desc: 'The only voice layer specifically designed for your database schema. Automatically classifies intent (tasks, journals, ideas) and routes them into standard Notion fields with 10-second undo safety.',
      quadrant: 'Top-Left Quadrant: Intent-Routing + Schema-Aware',
    },
    notion_ai: {
      name: 'Notion AI',
      desc: 'Built directly into Notion but acts purely as a page assistant. Lacks database routing capabilities; only modifies the page or block you are currently working in.',
      quadrant: 'Bottom-Right Quadrant: Single Destination + Schema-Blind',
    },
    notis: {
      name: 'Notis',
      desc: 'Quick capture tool that routes to preconfigured destinations, but does not read your database schemas. Fills out titles but lacks detailed field mapping and custom property parsing.',
      quadrant: 'Bottom-Left Quadrant: Intent-Routing + Schema-Blind',
    },
    audiopen: {
      name: 'AudioPen',
      desc: 'Elegant, standalone audio summarization app. It saves your refined transcripts inside its own siloed web platform rather than syncing them to database structures.',
      quadrant: 'Bottom-Right Quadrant: Single Destination + Schema-Blind',
    },
  };

  return (
    <div className="landing-shell min-h-screen flex flex-col text-foreground relative overflow-hidden">
      <div className="hero-glow hero-glow-1" aria-hidden="true" />
      <div className="hero-glow hero-glow-2" aria-hidden="true" />

      <MarketingHeader />

      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col gap-16 px-5 py-10 sm:py-16 sm:px-10">
        
        {/* Title */}
        <section className="flex flex-col gap-8 text-center items-center">
          <div className="status-pill status-pill-active fade-in-up">
            <span className="status-dot" />
            <span className="text-[9px] font-bold tracking-[0.2em]">VoiceBridge // Competitive Landscape</span>
          </div>

          <h1 className="text-balance max-w-2xl text-4xl font-extrabold leading-[1.05] tracking-[-0.04em] sm:text-5xl md:text-6xl fade-in-up delay-100 text-stone-950 dark:text-white">
            The{' '}
            <span className="gradient-text">
              empty quadrant.
            </span>
          </h1>

          <p className="max-w-md text-balance text-sm leading-relaxed fade-in-up delay-150 text-stone-700 dark:text-zinc-400">
            Plot every major voice capture tool on two axes: does it read your database schema, and does it route dynamically based on intent?
          </p>
        </section>

        {/* Quadrant Map Section */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center fade-in-up delay-200">
          
          {/* Visual Quadrant */}
          <div className="lg:col-span-6 flex justify-center">
            <div className="relative w-full aspect-square max-w-[420px] bg-[color:var(--bg-elevated)] border border-[color:var(--border-default)] rounded-xl p-8 flex items-center justify-center select-none shadow-lg">
              
              {/* Grid Lines */}
              <div className="absolute inset-x-8 h-px bg-[color:var(--border-default)]" />
              <div className="absolute inset-y-8 w-px bg-[color:var(--border-default)]" />

              {/* Axis Labels */}
              <span className="absolute top-2 text-[8px] font-mono font-bold tracking-widest text-[color:var(--text-muted)] uppercase">Routes by Intent</span>
              <span className="absolute bottom-2 text-[8px] font-mono font-bold tracking-widest text-[color:var(--text-muted)] uppercase">Single Destination</span>
              <span className="absolute left-2 top-1/2 -rotate-90 -translate-y-1/2 transform-gpu origin-center text-[8px] font-mono font-bold tracking-widest text-[color:var(--text-muted)] uppercase">Reads Schema</span>
              <span className="absolute right-2 top-1/2 rotate-90 translate-y-1/2 transform-gpu origin-center text-[8px] font-mono font-bold tracking-widest text-[color:var(--text-muted)] uppercase">Schema-Blind</span>

              {/* Plotted Points */}
              {/* VoiceBridge (Top-Left) */}
              <button
                type="button"
                onClick={() => setSelectedPoint('voicebridge')}
                className="absolute top-[28%] left-[28%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1.5 group cursor-pointer focus:outline-none"
              >
                <span className={`w-4.5 h-4.5 rounded-full border-2 transition-all duration-300 ${
                  selectedPoint === 'voicebridge'
                    ? 'bg-[color:var(--accent)] border-[color:var(--bg-primary)] scale-110 shadow-[0_0_12px_var(--accent)]'
                    : 'bg-zinc-500 border-transparent scale-90 group-hover:scale-100'
                }`} />
                <span className="text-[9px] font-mono font-bold text-stone-950 dark:text-white">VoiceBridge</span>
              </button>

              {/* Notion AI (Bottom-Right) */}
              <button
                type="button"
                onClick={() => setSelectedPoint('notion_ai')}
                className="absolute bottom-[28%] right-[28%] translate-x-1/2 translate-y-1/2 flex flex-col items-center gap-1.5 group cursor-pointer focus:outline-none"
              >
                <span className={`w-3.5 h-3.5 rounded-full border-2 transition-all duration-300 ${
                  selectedPoint === 'notion_ai'
                    ? 'bg-[color:var(--accent)] border-[color:var(--bg-primary)] scale-110 shadow-[0_0_12px_var(--accent)]'
                    : 'bg-zinc-500 border-transparent scale-90 group-hover:scale-100'
                }`} />
                <span className="text-[9px] font-mono font-bold text-stone-700 dark:text-zinc-500">Notion AI</span>
              </button>

              {/* Notis (Top-Right -> Single Dest/Intent Route) */}
              <button
                type="button"
                onClick={() => setSelectedPoint('notis')}
                className="absolute top-[28%] right-[28%] translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1.5 group cursor-pointer focus:outline-none"
              >
                <span className={`w-3.5 h-3.5 rounded-full border-2 transition-all duration-300 ${
                  selectedPoint === 'notis'
                    ? 'bg-[color:var(--accent)] border-[color:var(--bg-primary)] scale-110 shadow-[0_0_12px_var(--accent)]'
                    : 'bg-zinc-500 border-transparent scale-90 group-hover:scale-100'
                }`} />
                <span className="text-[9px] font-mono font-bold text-stone-700 dark:text-zinc-500">Notis</span>
              </button>

              {/* AudioPen (Bottom-Right) */}
              <button
                type="button"
                onClick={() => setSelectedPoint('audiopen')}
                className="absolute bottom-[18%] right-[18%] translate-x-1/2 translate-y-1/2 flex flex-col items-center gap-1.5 group cursor-pointer focus:outline-none"
              >
                <span className={`w-3.5 h-3.5 rounded-full border-2 transition-all duration-300 ${
                  selectedPoint === 'audiopen'
                    ? 'bg-[color:var(--accent)] border-[color:var(--bg-primary)] scale-110 shadow-[0_0_12px_var(--accent)]'
                    : 'bg-zinc-500 border-transparent scale-90 group-hover:scale-100'
                }`} />
                <span className="text-[9px] font-mono font-bold text-stone-700 dark:text-zinc-500">AudioPen</span>
              </button>

            </div>
          </div>

          {/* Details side cards */}
          <div className="lg:col-span-6 flex flex-col gap-4">
            <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-[color:var(--accent-text)] font-bold">Quadrant Plot Breakdown</span>
            <h3 className="text-xl font-bold text-stone-950 dark:text-white">
              {selectedPoint ? competitors[selectedPoint as keyof typeof competitors].name : 'Select a tool to compare'}
            </h3>
            <span className="text-[10px] font-mono text-[color:var(--accent)] uppercase font-semibold">
              {selectedPoint ? competitors[selectedPoint as keyof typeof competitors].quadrant : ''}
            </span>
            <p className="text-xs text-stone-600 dark:text-zinc-400 leading-relaxed">
              {selectedPoint ? competitors[selectedPoint as keyof typeof competitors].desc : 'Click on any competitor plotted in the quadrant system on the left to see detailed specifications.'}
            </p>
          </div>
        </section>

        {/* Feature Comparison Table */}
        <section className="fade-in-up delay-250">
          <div className="overflow-x-auto border border-[color:var(--border-default)] rounded-xl">
            <table className="w-full border-collapse font-sans text-xs text-left min-w-[640px]">
              <thead>
                <tr className="bg-[color:var(--bg-elevated)] border-b border-[color:var(--border-default)]">
                  <th className="p-4 font-mono uppercase tracking-widest text-[color:var(--text-muted)] text-[9px] font-bold">Feature</th>
                  <th className="p-4 font-mono uppercase tracking-widest text-[color:var(--accent)] text-[9px] font-bold bg-[color:var(--accent-glow)]">VoiceBridge</th>
                  <th className="p-4 font-mono uppercase tracking-widest text-[color:var(--text-muted)] text-[9px] font-bold">Notis</th>
                  <th className="p-4 font-mono uppercase tracking-widest text-[color:var(--text-muted)] text-[9px] font-bold">Notion AI</th>
                  <th className="p-4 font-mono uppercase tracking-widest text-[color:var(--text-muted)] text-[9px] font-bold">AudioPen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[color:var(--border-default)]">
                <tr>
                  <td className="p-4 font-bold text-stone-950 dark:text-white">Price</td>
                  <td className="p-4 bg-[color:var(--accent-glow)] font-bold text-[color:var(--accent-text)]">$12/mo flat</td>
                  <td className="p-4">$16–20/mo</td>
                  <td className="p-4">Business bundle add-on</td>
                  <td className="p-4">$8.25/mo</td>
                </tr>
                <tr>
                  <td className="p-4 font-bold text-stone-950 dark:text-white">Reads your schema</td>
                  <td className="p-4 bg-[color:var(--accent-glow)] text-emerald-500 font-bold">✓ (Auto-connects)</td>
                  <td className="p-4 text-rose-500">✕ (Blind)</td>
                  <td className="p-4 text-stone-700 dark:text-zinc-500">Current page only</td>
                  <td className="p-4 text-rose-500">✕ (Siloed)</td>
                </tr>
                <tr>
                  <td className="p-4 font-bold text-stone-950 dark:text-white">Routes by intent</td>
                  <td className="p-4 bg-[color:var(--accent-glow)] text-emerald-500 font-bold">✓ (Journal vs Task vs Idea)</td>
                  <td className="p-4">Single preset</td>
                  <td className="p-4 text-rose-500">✕</td>
                  <td className="p-4 text-rose-500">✕</td>
                </tr>
                <tr>
                  <td className="p-4 font-bold text-stone-950 dark:text-white">Fills Title + Date + Body</td>
                  <td className="p-4 bg-[color:var(--accent-glow)] text-emerald-500 font-bold">✓ (Extracts from speech)</td>
                  <td className="p-4">Title only</td>
                  <td className="p-4">Requires manual prompt</td>
                  <td className="p-4">Title only</td>
                </tr>
                <tr>
                  <td className="p-4 font-bold text-stone-950 dark:text-white">Undo + Confidence checks</td>
                  <td className="p-4 bg-[color:var(--accent-glow)] text-emerald-500 font-bold">✓ (10s Undo window)</td>
                  <td className="p-4 text-rose-500">✕</td>
                  <td className="p-4">Manual edit only</td>
                  <td className="p-4 text-rose-500">✕</td>
                </tr>
                <tr>
                  <td className="p-4 font-bold text-stone-950 dark:text-white">Multi-App Roadmap</td>
                  <td className="p-4 bg-[color:var(--accent-glow)] text-emerald-500 font-bold">✓ (Google, Obsidian, etc)</td>
                  <td className="p-4 text-rose-500">✕</td>
                  <td className="p-4 text-rose-500">✕</td>
                  <td className="p-4 text-rose-500">✕</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Roadmap timeline */}
        <section className="fade-in-up delay-300">
          <div className="bg-[color:var(--bg-elevated)] border border-[color:var(--border-default)] rounded-xl p-8 sm:p-12">
            <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-[color:var(--accent)] font-bold">Multi-Destination Expansion</span>
            <h2 className="text-2xl font-bold text-stone-950 dark:text-white mt-2 mb-8">
              One Refinement Engine. Every Note-Taker You Use.
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
              <div className="flex flex-col gap-2.5">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[color:var(--accent-text)] font-semibold">Phase 01 · Now</span>
                <h4 className="text-sm font-bold text-stone-950 dark:text-white">Notion Adapter</h4>
                <p className="text-xs text-stone-600 dark:text-zinc-400 leading-relaxed">
                  Schema-aware capture across your databases, automated classification of notes/tasks/ideas, and robust safety tools.
                </p>
              </div>

              <div className="flex flex-col gap-2.5">
                <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 font-semibold">Phase 02 · Next</span>
                <h4 className="text-sm font-bold text-stone-950 dark:text-white">Google Docs · OneNote · Obsidian</h4>
                <p className="text-xs text-stone-600 dark:text-zinc-400 leading-relaxed">
                  Same premium transcription engine and UI adapted to update docs, sections, and markdown files natively.
                </p>
              </div>

              <div className="flex flex-col gap-2.5">
                <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 font-semibold">Phase 03 · Later</span>
                <h4 className="text-sm font-bold text-stone-950 dark:text-white">Workspace Graph relations</h4>
                <p className="text-xs text-stone-600 dark:text-zinc-400 leading-relaxed">
                  Dynamic linkings, database relations, and property fields mapped directly from verbal tags.
                </p>
              </div>
            </div>
          </div>
        </section>

      </main>

      <MarketingFooter />
    </div>
  );
}
