'use client';

import { useState, useEffect } from 'react';
import MarketingHeader from '@/components/MarketingHeader';
import MarketingFooter from '@/components/MarketingFooter';

function SoundWaveWidget() {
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
            'NOTION: Verifying database schema on connection…',
            'NOTION: Routing based on user intent mapping…',
            'NOTION: Exporting note to Notes DB (saved)…',
            'SYSTEM: Pipeline sync complete.',
          ]);
        }
        return next;
      });
    }, 4000);
    return () => clearInterval(id);
  }, []);

  const steps = [
    { label: '01_AUDIO_CAPTURE', icon: '🎙️', desc: 'Tap record and speak naturally' },
    { label: '02_GEMINI_CLASSIFICATION', icon: '🧠', desc: 'Classify content and extract date/tasks' },
    { label: '03_INTENT_ROUTING', icon: '🔌', desc: 'Auto-save to the mapped Notion DB' },
  ];

  return (
    <div className="w-full bg-[color:var(--bg-elevated)] border border-[color:var(--border-default)] p-6 flex flex-col gap-4 text-[color:var(--text-secondary)] font-mono text-xs select-none relative overflow-hidden rounded-xl">
      <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-xl">
        <div
          className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[color:var(--accent)]/40 to-transparent"
          style={{ animation: 'scan 3s ease-in-out infinite' }}
        />
      </div>
      
      <div className="flex items-center justify-between border-b border-[color:var(--border-default)] pb-3">
        <div className="flex items-center gap-2">
          <div className="flex gap-1.5">
            <div className="w-2 h-2 rounded-full bg-red-500/60" />
            <div className="w-2 h-2 rounded-full bg-yellow-500/60" />
            <div className="w-2 h-2 rounded-full bg-green-500/60" />
          </div>
          <span className="text-[10px] tracking-[0.18em] text-zinc-500 dark:text-zinc-400 uppercase font-bold">
            VB_STREAM_CONSOLE v0.2
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 bg-emerald-500/80 animate-ping rounded-full" />
          <span className="text-[9px] uppercase tracking-wider text-emerald-600 dark:text-emerald-400 font-bold">Streaming</span>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {steps.map((step, i) => (
          <div
            key={step.label}
            className={`p-3 border transition-all duration-500 rounded-lg ${
              activeStep === i
                ? 'border-[color:var(--accent)]/35 bg-[color:var(--accent-glow)]'
                : 'border-[color:var(--border-default)] opacity-40'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2">
                <span className="text-sm">{step.icon}</span>
                <span className="text-[9px] uppercase tracking-wider text-[color:var(--accent-text)] font-bold">
                  {step.label}
                </span>
              </div>
              {activeStep === i && (
                <span className="text-[8px] uppercase border border-[color:var(--accent)]/30 bg-[color:var(--accent-glow)] text-[color:var(--accent-text)] font-bold rounded px-1.5 py-0.5">
                  Processing
                </span>
              )}
            </div>
            <p className="text-[10px] text-[color:var(--text-muted)] mt-1">{step.desc}</p>
          </div>
        ))}
      </div>

      <div className="bg-[color:var(--bg-primary)] border border-[color:var(--border-default)] p-3 text-[10px] text-[color:var(--text-secondary)] font-mono h-28 overflow-y-auto flex flex-col gap-1 select-text rounded">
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

export default function HowItWorksPage() {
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
            <span className="text-[9px] font-bold tracking-[0.2em]">VoiceBridge // Core Flow</span>
          </div>

          <h1 className="text-balance max-w-2xl text-4xl font-extrabold leading-[1.05] tracking-[-0.04em] sm:text-5xl md:text-6xl fade-in-up delay-100 text-stone-950 dark:text-white">
            Talk it once.{' '}
            <span className="gradient-text">
              We route it right.
            </span>
          </h1>

          <p className="max-w-md text-balance text-sm leading-relaxed fade-in-up delay-150 text-stone-700 dark:text-zinc-400">
            Learn how VoiceBridge maps database schemas, detects intent, and updates your Notion workspace in under 5 seconds.
          </p>
        </section>

        {/* 3-Step Pipeline & SoundWave Stream */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          
          {/* Pipeline cards */}
          <div className="lg:col-span-7 flex flex-col gap-6 fade-in-up delay-200">
            <div className="feature-card p-6 flex gap-4 rounded-xl items-start">
              <div className="step-badge">01</div>
              <div className="flex flex-col gap-1.5">
                <h3 className="font-bold text-stone-950 dark:text-white">Hit record. Speak naturally.</h3>
                <p className="text-xs text-stone-600 dark:text-zinc-400 leading-relaxed">
                  Open the web app inside desktop Chrome or mobile Safari. Tap record and share your thoughts. Speak in loose fragments or long monologues — both work.
                </p>
              </div>
            </div>

            <div className="feature-card p-6 flex gap-4 rounded-xl items-start">
              <div className="step-badge">02</div>
              <div className="flex flex-col gap-1.5">
                <h3 className="font-bold text-stone-950 dark:text-white">Gemini parses your intent.</h3>
                <p className="text-xs text-stone-600 dark:text-zinc-400 leading-relaxed">
                  Gemini analyzes the spoken words. It isolates key tasks, extracts the date context, writes a clean summary, and classifies if the note is a journal entry, a tasks list, or a design idea.
                </p>
              </div>
            </div>

            <div className="feature-card p-6 flex gap-4 rounded-xl items-start">
              <div className="step-badge">03</div>
              <div className="flex flex-col gap-1.5">
                <h3 className="font-bold text-stone-950 dark:text-white">Filing lands in Notion automatically.</h3>
                <p className="text-xs text-stone-600 dark:text-zinc-400 leading-relaxed">
                  The structured note routes directly into the correct Notion database based on your mapped intents. Fills all matching schema fields (Title, Date, Content). Complete with a 10-second undo safeguard.
                </p>
              </div>
            </div>
          </div>

          {/* Interactive Console Stream */}
          <div className="lg:col-span-5 fade-in-up delay-250">
            <SoundWaveWidget />
          </div>
        </section>

        {/* The Insight Section */}
        <section className="bg-[color:var(--bg-elevated)] border border-[color:var(--border-default)] rounded-xl p-8 sm:p-12 text-center max-w-3xl mx-auto fade-in-up delay-300">
          <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-[color:var(--accent)] font-bold">The Core Insight</span>
          <h2 className="text-2xl font-bold text-stone-950 dark:text-white mt-3 mb-6">
            You don&apos;t need another raw transcription tool.
          </h2>
          <p className="text-xs text-stone-600 dark:text-zinc-400 leading-relaxed mb-8">
            You already designed the perfect Notion database system for a keyboard. The bottleneck isn&apos;t typing — it is **routing**. Knowing that this spoken reflection belongs to your **Notes DB** under a `Journal` category with a date tag of `Today`.
          </p>
          <div className="h-px bg-gradient-to-r from-transparent via-[color:var(--accent)]/30 to-transparent my-6" />
          <p className="font-serif italic text-lg sm:text-xl text-[color:var(--accent-text)]">
            &ldquo;Your database schemas are designed. VoiceBridge connects your voice directly to them.&rdquo;
          </p>
        </section>

        {/* Demo moment capture box */}
        <section className="fade-in-up delay-400">
          <div className="bg-[color:var(--bg-elevated)] text-[color:var(--text-primary)] rounded-xl p-8 sm:p-12 text-center relative border border-[color:var(--border-default)]">
            <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-[color:var(--accent)] font-bold">Simulation</span>
            <h3 className="text-xl font-bold text-[color:var(--text-primary)] mt-2 mb-6">Pipeline Demo Captured</h3>
            
            <div className="bg-zinc-950 dark:bg-zinc-900 border border-[color:var(--border-default)] font-mono text-xs rounded-lg p-6 max-w-xl mx-auto text-left flex flex-col gap-4 text-zinc-100 dark:text-zinc-300">
              <p className="leading-relaxed italic text-zinc-100 dark:text-zinc-100">
                &ldquo;Reflecting on this week — the team showed up when I couldn&apos;t, and I want to remember that feeling next time I doubt the people I&apos;m building with.&rdquo;
              </p>
              <div className="h-px bg-zinc-800" />
              <div className="flex justify-between items-center flex-wrap gap-2 text-[10px] text-zinc-400 dark:text-zinc-400 font-bold uppercase tracking-wider">
                <span>Notes DB · Journal entry</span>
                <span className="text-emerald-400">96% Intent Match</span>
              </div>
              <div className="flex gap-4 text-[10px] text-zinc-500 dark:text-zinc-500 mt-1">
                <span>[Saved]</span>
                <span className="underline hover:text-white dark:hover:text-white cursor-pointer">Open in Notion ↗</span>
                <span className="underline hover:text-white dark:hover:text-white cursor-pointer">Undo (10s)</span>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-[color:var(--text-secondary)] mt-8 max-w-md mx-auto">
              One spoken thought. Processed & filed in the right place. 
              **You never open Notion, tag it, or format title pages manually.**
            </p>
          </div>
        </section>

      </main>

      <MarketingFooter />
    </div>
  );
}
