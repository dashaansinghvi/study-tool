'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

const ROTATING = ['filed.', 'sorted.', 'captured.', 'in Notion.'];

const NOTE_TYPES = [
  {
    label: 'Fleeting thought',
    example:
      '“The second chapter only works if the narrator is unreliable from page one.”',
    dest: 'Inbox · Ideas',
  },
  {
    label: 'Journal entry',
    example: '“Today felt heavy until the 4pm walk. Note: protect that walk.”',
    dest: 'Journal · 2026',
  },
  {
    label: 'Research note',
    example:
      '“Paper claims 23% lift but the control group is self-selected — dig in.”',
    dest: 'Reading · To review',
  },
  {
    label: 'Meeting takeaway',
    example: '“Maria pushed back on the pricing tier. Revisit before Friday.”',
    dest: 'Notes · Work',
  },
];

const STEPS = [
  {
    n: '01',
    title: 'Tap and talk.',
    body: 'One tap from your home screen. Say what is on your mind, hands free, eyes off the phone.',
  },
  {
    n: '02',
    title: 'Gemini structures the thought.',
    body: 'Title, summary, key points, and any tasks found — extracted from the raw transcript. The date is set automatically.',
  },
  {
    n: '03',
    title: 'Filed in Notion, exactly where it belongs.',
    body: 'When a default destination is connected, the structured note exports automatically — no extra taps.',
  },
];

const HIGHLIGHTS = [
  {
    tag: 'voice-first',
    title: 'Voice-first, not voice-bolted-on.',
    body: 'Built from the tap, not retrofitted. The whole flow assumes your hands are busy and your phone is in your pocket.',
  },
  {
    tag: 'bring your own',
    title: 'Bring your own Notion.',
    body: 'We do not host your second brain — we route into it. Your databases, your properties, your system.',
  },
  {
    tag: 'gemini',
    title: 'Gemini does the structure work.',
    body: 'Transcripts become titles, summaries, key points, and any tasks found. You confirm the destination once.',
  },
  {
    tag: 'calm',
    title: 'Library quiet. No notifications.',
    body: 'No streaks, no badges, no nudges. Capture, file, walk away. The product disappears the moment you are done.',
  },
];

const COMING_SOON = [
  { emoji: '📓', label: 'Apple Notes' },
  { emoji: '🟣', label: 'Obsidian' },
  { emoji: '📱', label: 'Native iPhone app' },
];

const SITUATIONS = [
  'You finish a podcast walk with three ideas you swear you will write down. You don’t.',
  'Your voice memos app has 84 unplayed recordings. Each one felt important at the time.',
  'You journal in bursts — always when you can’t reach the keyboard.',
  'Half your best thinking happens in the shower, the car, or on the way to bed.',
  'You read a paragraph that lands, and by the time you’re at your desk the angle is gone.',
  'You keep meaning to set up the perfect Notion system. Instead you keep texting yourself.',
];

const FAQ = [
  {
    q: 'When does it launch?',
    a: 'We are in private beta now and opening waves through 2026. Waitlist signups get first access — earliest cohorts first.',
  },
  {
    q: 'Do I need a Notion account?',
    a: 'Yes for the live integration. VoiceBridge routes voice into your Notion — we do not host the notes ourselves. Connect your workspace once and pick a default destination.',
  },
  {
    q: 'How does the AI work?',
    a: 'Gemini transcribes and structures each note into a title, summary, key points, and any tasks found. The date is set automatically. Tasks are extracted when they exist — they are not invented if you did not mention any.',
  },
  {
    q: 'What does it cost?',
    a: 'Every account gets the first 2 minutes of voice processing free. VoiceBridge Pro is $12/month and includes 200 voice minutes/month fair-use, Notion export, full note history, and Gemini-powered processing. Cancel anytime.',
  },
  {
    q: 'What about other destinations?',
    a: 'Notion is live today. Apple Notes, Obsidian, and a native iPhone app are coming soon. Connect Notion now and we will roll others in as they ship.',
  },
  {
    q: 'What happens to my voice data?',
    a: 'Audio is transcribed and discarded by default — we do not keep recordings unless you opt in. Transcripts and routing decisions live in your Notion, not on our servers.',
  },
];

function RotatingWord() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((v) => (v + 1) % ROTATING.length), 2500);
    return () => clearInterval(id);
  }, []);
  return (
    <span
      key={i}
      className="waitlist-rotate inline-block"
      style={{ color: 'var(--wl-primary)' }}
    >
      {ROTATING[i]}
    </span>
  );
}

export default function WaitlistPage() {
  return (
    <div className="waitlist-shell">
      <style>{`
        .waitlist-shell {
          --wl-bg: #f5f0e8;
          --wl-surface: #e8dfd0;
          --wl-border: #ddd3c2;
          --wl-fg: #2b1f18;
          --wl-muted: #6b5d52;
          --wl-primary: #a47864;
          --wl-primary-ink: #f5f0e8;
          background-color: var(--wl-bg);
          color: var(--wl-fg);
          min-height: 100vh;
          font-family: var(--font-geist-sans), Inter, ui-sans-serif, system-ui,
            sans-serif;
        }
        .waitlist-shell h1,
        .waitlist-shell h2,
        .waitlist-shell h3 {
          letter-spacing: -0.02em;
          font-weight: 500;
        }
        .waitlist-mono {
          font-family: var(--font-geist-mono), ui-monospace, monospace;
        }
        @keyframes wl-rotate-in {
          0% {
            transform: translateY(0.3em);
            opacity: 0;
          }
          100% {
            transform: translateY(0);
            opacity: 1;
          }
        }
        .waitlist-rotate {
          animation: wl-rotate-in 320ms cubic-bezier(0.2, 0.7, 0.2, 1) both;
        }
        @keyframes wl-ping {
          0% {
            transform: scale(0.95);
            opacity: 0.8;
          }
          80%,
          100% {
            transform: scale(1.4);
            opacity: 0;
          }
        }
        .waitlist-ping {
          animation: wl-ping 2.4s cubic-bezier(0, 0, 0.2, 1) infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .waitlist-rotate,
          .waitlist-ping {
            animation: none !important;
          }
        }
      `}</style>

      {/* Top nav */}
      <header className="px-6 pt-6">
        <nav className="mx-auto flex max-w-[1080px] items-center justify-between">
          <Link
            href="/"
            className="waitlist-mono text-xs uppercase tracking-[0.2em]"
            style={{ color: 'var(--wl-fg)' }}
          >
            voicebridge
          </Link>
          <div className="flex items-center gap-5 text-sm">
            <Link
              href="/"
              className="hover:underline"
              style={{ color: 'var(--wl-muted)' }}
            >
              Main site
            </Link>
            <Link
              href="/login"
              className="hover:underline"
              style={{ color: 'var(--wl-muted)' }}
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="rounded-md px-4 py-2 text-sm font-medium transition-colors"
              style={{
                background: 'var(--wl-primary)',
                color: 'var(--wl-primary-ink)',
              }}
            >
              Join waitlist
            </Link>
          </div>
        </nav>
      </header>

      {/* Hero */}
      <section className="px-6 py-20 sm:py-28">
        <div className="mx-auto max-w-3xl text-center flex flex-col items-center gap-7">
          <div
            className="flex items-center gap-2 waitlist-mono text-xs uppercase tracking-[0.2em]"
            style={{ color: 'var(--wl-muted)' }}
          >
            <span
              className="inline-block h-1.5 w-1.5 rounded-full"
              style={{ background: 'var(--wl-primary)' }}
            />
            voicebridge — private beta
          </div>

          <h1 className="text-5xl sm:text-6xl md:text-7xl leading-[1.05]">
            <span>Tap, talk, </span>
            <RotatingWord />
          </h1>

          <p
            className="text-lg md:text-xl max-w-xl leading-relaxed"
            style={{ color: 'var(--wl-muted)' }}
          >
            The voice-first capture layer for note takers. One tap, one
            thought — transcribed, structured by Gemini, and filed inside your
            Notion exactly where it belongs. No retyping. No triage.
          </p>

          <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
            <Link
              href="/register"
              className="inline-flex items-center justify-center rounded-md px-7 py-3.5 text-base font-medium transition-colors"
              style={{
                background: 'var(--wl-primary)',
                color: 'var(--wl-primary-ink)',
              }}
            >
              Join the waitlist
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex items-center justify-center rounded-md border px-7 py-3.5 text-base font-medium transition-colors"
              style={{
                borderColor: 'var(--wl-fg)',
                color: 'var(--wl-fg)',
              }}
            >
              How it works
            </a>
          </div>

          <p
            className="text-sm"
            style={{ color: 'var(--wl-muted)', opacity: 0.85 }}
          >
            Create an account in 30 seconds. First 2 minutes of voice processing
            are free.
          </p>
        </div>
      </section>

      {/* Problem */}
      <section className="px-6 py-24 md:py-28">
        <div className="mx-auto max-w-[680px] text-center">
          <h2 className="text-4xl md:text-5xl mb-8">
            Your best thinking is stuck in voice memos.
          </h2>
          <p
            className="text-xl leading-[1.7]"
            style={{ color: 'var(--wl-muted)' }}
          >
            You capture it on the walk, in the car, between meetings. Then it
            sits there — unreviewed, unfiled, untouched — because typing it up
            later is a tax you keep refusing to pay.
          </p>
          <p
            className="mt-4 text-xl leading-[1.7]"
            style={{ color: 'var(--wl-muted)' }}
          >
            Recording isn’t the problem. Filing is.
          </p>
        </div>
      </section>

      {/* What is */}
      <section className="px-6 py-20 md:py-24">
        <div className="mx-auto grid max-w-[1080px] items-center gap-16 md:grid-cols-2 md:gap-20">
          <div>
            <p
              className="waitlist-mono mb-5 text-xs uppercase tracking-[0.2em]"
              style={{ color: 'var(--wl-primary)' }}
            >
              What it is
            </p>
            <h2 className="mb-6 text-4xl md:text-5xl">
              Tap once. Talk. We file it where it belongs.
            </h2>
            <p
              className="mb-4 text-lg leading-relaxed"
              style={{ color: 'var(--wl-muted)' }}
            >
              VoiceBridge isn’t another note app — it’s the bridge between how
              you naturally capture (voice, on the go) and where you actually
              work (Notion).
            </p>
            <p
              className="mb-6 text-lg leading-relaxed"
              style={{ color: 'var(--wl-muted)' }}
            >
              Voice memos pile up unreviewed. ChatGPT forgets your system.
              Manual Notion entry is the tax you keep skipping. VoiceBridge
              closes the loop in two human touch points: you say it, we confirm
              where it lands.
            </p>
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {['hands-free', 'voice-first', 'your Notion, your structure'].map(
                (item) => (
                  <li key={item} className="flex items-center gap-2">
                    <span
                      className="inline-block h-1 w-1 rounded-full"
                      style={{ background: 'var(--wl-primary)' }}
                    />
                    {item}
                  </li>
                ),
              )}
            </ul>
          </div>

          <div
            className="rounded-xl p-10 md:p-12"
            style={{ background: 'var(--wl-surface)' }}
          >
            <div className="flex flex-col items-center gap-8 text-center">
              <div className="relative flex h-32 w-32 items-center justify-center">
                <span
                  className="waitlist-ping absolute inset-0 rounded-full border-2"
                  style={{ borderColor: 'rgba(164,120,100,0.5)' }}
                />
                <span
                  className="absolute inset-4 rounded-full border-2"
                  style={{ borderColor: 'rgba(164,120,100,0.8)' }}
                />
                <span
                  className="absolute inset-10 rounded-full"
                  style={{ background: 'var(--wl-primary)' }}
                />
              </div>
              <div className="w-full">
                <p className="waitlist-mono text-left text-sm leading-relaxed">
                  <span style={{ color: 'var(--wl-muted)' }}>&gt; </span>
                  The unreliable narrator idea only works if we plant the doubt
                  on page one.
                </p>
                <div
                  className="my-4 h-px"
                  style={{ background: 'var(--wl-border)' }}
                />
                <div
                  className="waitlist-mono flex items-center justify-between text-xs"
                  style={{ color: 'var(--wl-muted)' }}
                >
                  <span>filed to</span>
                  <span style={{ color: 'var(--wl-fg)' }}>
                    📝 Ideas · Writing
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Note-first */}
      <section className="px-6 py-24 md:py-28">
        <div className="mx-auto max-w-[1080px]">
          <div className="mb-14 max-w-2xl">
            <p
              className="waitlist-mono mb-4 text-xs uppercase tracking-[0.2em]"
              style={{ color: 'var(--wl-primary)' }}
            >
              Built for notes first
            </p>
            <h2 className="mb-5 text-4xl md:text-5xl">
              A note app you talk to. Not a task app that takes notes.
            </h2>
            <p
              className="text-lg leading-relaxed"
              style={{ color: 'var(--wl-muted)' }}
            >
              VoiceBridge is tuned for the way note takers actually think out
              loud — fleeting ideas, journal entries, research, meeting
              threads. Tasks are extracted when you mention them, never
              invented. Today, we do one thing well: get your{' '}
              <em>thinking</em> into Notion.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            {NOTE_TYPES.map((n) => (
              <div
                key={n.label}
                className="flex flex-col gap-4 rounded-xl p-7"
                style={{ background: 'var(--wl-surface)' }}
              >
                <span
                  className="waitlist-mono text-[11px] uppercase tracking-[0.18em]"
                  style={{ color: 'var(--wl-muted)' }}
                >
                  {n.label}
                </span>
                <p className="text-xl leading-snug">{n.example}</p>
                <div
                  className="mt-auto flex items-center justify-between border-t pt-4 waitlist-mono text-xs"
                  style={{ borderColor: 'var(--wl-border)' }}
                >
                  <span style={{ color: 'var(--wl-muted)' }}>filed to</span>
                  <span>{n.dest}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section
        id="how-it-works"
        className="px-6 py-24 md:py-28"
        style={{ background: 'rgba(232,223,208,0.45)' }}
      >
        <div className="mx-auto max-w-[1080px]">
          <div className="mb-16 text-center">
            <p
              className="waitlist-mono mb-4 text-xs uppercase tracking-[0.2em]"
              style={{ color: 'var(--wl-primary)' }}
            >
              How it works
            </p>
            <h2 className="mx-auto max-w-2xl text-4xl md:text-5xl">
              Two human touch points. Everything else is automation.
            </h2>
          </div>

          <div className="grid gap-12 md:grid-cols-3 md:gap-16">
            {STEPS.map(({ n, title, body }) => (
              <div key={n} className="flex flex-col">
                <span
                  className="mb-6 text-6xl"
                  style={{ color: 'var(--wl-primary)' }}
                >
                  {n}
                </span>
                <h3 className="mb-3 text-2xl">{title}</h3>
                <p
                  className="text-base leading-relaxed"
                  style={{ color: 'var(--wl-muted)' }}
                >
                  {body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why different */}
      <section className="px-6 py-24 md:py-28">
        <div className="mx-auto max-w-[1080px]">
          <div className="mb-14 max-w-2xl">
            <p
              className="waitlist-mono mb-4 text-xs uppercase tracking-[0.2em]"
              style={{ color: 'var(--wl-primary)' }}
            >
              Why it’s different
            </p>
            <h2 className="text-4xl md:text-5xl">
              A router, not another note app.
            </h2>
          </div>

          <ul className="flex flex-col">
            {HIGHLIGHTS.map((h, i) => (
              <li
                key={h.title}
                className={`grid gap-4 py-8 md:grid-cols-[180px_1fr] md:gap-12 md:py-10 ${
                  i !== 0 ? 'border-t ml-0 md:ml-6' : ''
                }`}
                style={{ borderColor: 'var(--wl-border)' }}
              >
                <span className="inline-flex items-center self-start">
                  <span
                    className="rounded-full waitlist-mono px-3 py-1.5 text-xs uppercase tracking-wider"
                    style={{ background: 'var(--wl-surface)' }}
                  >
                    {h.tag}
                  </span>
                </span>
                <div>
                  <h3 className="mb-2 text-2xl md:text-[28px]">{h.title}</h3>
                  <p
                    className="max-w-2xl text-base leading-relaxed"
                    style={{ color: 'var(--wl-muted)' }}
                  >
                    {h.body}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Pricing */}
      <section className="px-6 py-20 md:py-24">
        <div className="mx-auto max-w-[1080px]">
          <div className="mb-12 text-center">
            <p
              className="waitlist-mono mb-4 text-xs uppercase tracking-[0.2em]"
              style={{ color: 'var(--wl-primary)' }}
            >
              Pricing
            </p>
            <h2 className="mx-auto max-w-2xl text-4xl md:text-5xl">
              Start free. Upgrade when you&rsquo;re ready.
            </h2>
          </div>

          <div className="mx-auto grid max-w-3xl gap-5 sm:grid-cols-2">
            <div
              className="rounded-xl p-8"
              style={{ background: 'var(--wl-surface)' }}
            >
              <p
                className="waitlist-mono mb-3 text-[11px] uppercase tracking-[0.18em]"
                style={{ color: 'var(--wl-muted)' }}
              >
                Free trial
              </p>
              <p className="mb-2 text-3xl">First 2 minutes</p>
              <p
                className="text-base leading-relaxed"
                style={{ color: 'var(--wl-muted)' }}
              >
                Every account gets the first 2 minutes of voice processing
                free. No card, no commitment.
              </p>
            </div>
            <div
              className="rounded-xl p-8"
              style={{
                background: 'var(--wl-fg)',
                color: 'var(--wl-primary-ink)',
              }}
            >
              <p
                className="waitlist-mono mb-3 text-[11px] uppercase tracking-[0.18em]"
                style={{ color: 'rgba(245,240,232,0.65)' }}
              >
                VoiceBridge Pro
              </p>
              <p className="mb-2 text-3xl">
                $12<span className="text-base"> / month</span>
              </p>
              <p
                className="text-base leading-relaxed"
                style={{ color: 'rgba(245,240,232,0.75)' }}
              >
                200 voice minutes/month fair-use. Notion export, full note
                history, Gemini-powered processing. Cancel anytime.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Coming soon */}
      <section className="px-6 py-20">
        <div className="mx-auto max-w-[1080px]">
          <div className="mb-10 text-center">
            <p
              className="waitlist-mono mb-3 text-xs uppercase tracking-[0.2em]"
              style={{ color: 'var(--wl-primary)' }}
            >
              Coming soon
            </p>
            <h2 className="mb-3 text-3xl md:text-4xl">
              Today Notion. Tomorrow, wherever you already work.
            </h2>
            <p
              className="mx-auto max-w-xl text-base"
              style={{ color: 'var(--wl-muted)' }}
            >
              Pick the destination you care about. Join the waitlist and we
              will ping you the day that bridge opens.
            </p>
          </div>

          <div className="mx-auto grid max-w-3xl gap-4 sm:grid-cols-3">
            {COMING_SOON.map((it) => (
              <div
                key={it.label}
                className="flex flex-col items-center gap-2 rounded-xl p-6 text-center"
                style={{ background: 'var(--wl-surface)' }}
              >
                <span className="text-3xl">{it.emoji}</span>
                <span className="text-base font-medium">{it.label}</span>
                <span
                  className="waitlist-mono text-xs uppercase tracking-wider"
                  style={{ color: 'var(--wl-muted)' }}
                >
                  coming soon
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Who for */}
      <section className="px-6 py-24 md:py-28">
        <div className="mx-auto max-w-[1080px]">
          <div className="mb-14 max-w-2xl">
            <p
              className="waitlist-mono mb-4 text-xs uppercase tracking-[0.2em]"
              style={{ color: 'var(--wl-primary)' }}
            >
              You’ll know this is for you if…
            </p>
            <h2 className="text-4xl md:text-5xl">
              Any of this sounds suspiciously like you.
            </h2>
          </div>

          <ul className="grid gap-x-12 gap-y-2 sm:grid-cols-2">
            {SITUATIONS.map((s) => (
              <li
                key={s}
                className="flex items-start gap-4 border-t py-5"
                style={{ borderColor: 'var(--wl-border)' }}
              >
                <span
                  aria-hidden="true"
                  className="mt-3 h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ background: 'var(--wl-primary)' }}
                />
                <p className="text-lg leading-relaxed">{s}</p>
              </li>
            ))}
          </ul>

          <p
            className="mt-10 max-w-xl text-base"
            style={{ color: 'var(--wl-muted)' }}
          >
            You don’t need a label for it. VoiceBridge is for the thinking that
            happens between the keyboards.
          </p>
        </div>
      </section>

      {/* FAQ */}
      <section className="px-6 py-24 md:py-28">
        <div className="mx-auto max-w-[760px]">
          <div className="mb-12 text-center">
            <p
              className="waitlist-mono mb-4 text-xs uppercase tracking-[0.2em]"
              style={{ color: 'var(--wl-primary)' }}
            >
              FAQ
            </p>
            <h2 className="text-4xl md:text-5xl">Quietly answered.</h2>
          </div>

          <div className="flex flex-col">
            {FAQ.map((item, i) => (
              <details
                key={i}
                className="group border-b py-6"
                style={{ borderColor: 'var(--wl-border)' }}
              >
                <summary
                  className="flex cursor-pointer items-center justify-between text-xl"
                  style={{ listStyle: 'none' }}
                >
                  {item.q}
                  <span
                    className="ml-4 text-2xl transition-transform group-open:rotate-45"
                    style={{ color: 'var(--wl-muted)' }}
                  >
                    +
                  </span>
                </summary>
                <p
                  className="mt-4 text-base leading-relaxed"
                  style={{ color: 'var(--wl-muted)' }}
                >
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="px-6 py-28 md:py-36">
        <div className="mx-auto flex max-w-2xl flex-col items-center gap-6 text-center">
          <svg
            width="120"
            height="14"
            viewBox="0 0 120 14"
            fill="none"
            aria-hidden="true"
            className="mb-2"
            style={{ color: 'rgba(164,120,100,0.6)' }}
          >
            <path
              d="M2 7 Q 30 1, 50 7 T 118 7"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeDasharray="48 6"
            />
          </svg>
          <h2 className="text-4xl leading-tight md:text-5xl">
            The first note takers get the bridge first.
          </h2>
          <p
            className="max-w-md text-lg"
            style={{ color: 'var(--wl-muted)' }}
          >
            Limited early-access cohorts. Join the waitlist and be in the room
            when the doors open.
          </p>
          <div className="pt-3">
            <Link
              href="/register"
              className="inline-flex items-center justify-center rounded-md px-7 py-3.5 text-base font-medium transition-colors"
              style={{
                background: 'var(--wl-primary)',
                color: 'var(--wl-primary-ink)',
              }}
            >
              Claim your spot
            </Link>
          </div>
          <p
            className="text-sm"
            style={{ color: 'var(--wl-muted)', opacity: 0.85 }}
          >
            30 seconds to create an account. First 2 minutes of voice
            processing are free.
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer
        className="border-t px-6 py-10"
        style={{ borderColor: 'var(--wl-border)' }}
      >
        <div
          className="mx-auto flex max-w-[1080px] flex-col items-center justify-between gap-4 text-sm md:flex-row"
          style={{ color: 'var(--wl-muted)' }}
        >
          <span className="text-base tracking-tight" style={{ color: 'var(--wl-fg)' }}>
            voicebridge
          </span>
          <nav className="flex items-center gap-5 text-xs">
            <Link href="/" className="hover:underline">
              Main site
            </Link>
            <span style={{ color: 'var(--wl-border)' }}>·</span>
            <Link href="/login" className="hover:underline">
              Sign in
            </Link>
            <span style={{ color: 'var(--wl-border)' }}>·</span>
            <Link href="/register" className="hover:underline">
              Join waitlist
            </Link>
          </nav>
          <span className="text-xs">© 2026 VoiceBridge · Built quiet.</span>
        </div>
      </footer>
    </div>
  );
}
