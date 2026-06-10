'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function OnboardingQuestions({
  initialEmail,
}: {
  initialEmail: string;
}) {
  const router = useRouter();
  
  // Form states
  const [displayName, setDisplayName] = useState('');
  const [language, setLanguage] = useState('auto');
  const [summaryStyle, setSummaryStyle] = useState('executive');
  const [useCase, setUseCase] = useState('work');
  
  // Status states
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = displayName.trim();
    if (!name) {
      setError('Please enter a valid display name.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      // 1. Save Display Name to DB
      const res = await fetch('/api/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ display_name: name }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || 'Failed to save onboarding questions.');
      }

      // 2. Save preferences in Local Storage (Propagates to Settings and Recording Dashboard)
      if (typeof window !== 'undefined') {
        localStorage.setItem('voicebridge-model-language', language);
        localStorage.setItem('voicebridge-summary-style', summaryStyle);
        localStorage.setItem('voicebridge-use-case', useCase);
        localStorage.setItem('voicebridge-show-greeting', 'true');
      }

      setSuccess(true);
      
      // Dynamic page refresh to reload server layout immediately
      router.refresh();
      
      // Small visual delay before scroll reload
      setTimeout(() => {
        router.push('/app/onboarding');
      }, 1000);
      
    } catch (err: any) {
      setError(err.message || 'An error occurred. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="relative overflow-hidden rounded-xl border border-[color:var(--border-default)] bg-[color:var(--bg-elevated)]/50 backdrop-blur-sm p-6 shadow-md animate-fade-in w-full">
      {/* Decorative Halo Glow */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-xl">
        <div
          className="absolute -right-10 -top-10 rounded-full"
          style={{
            width: 180,
            height: 180,
            background: 'radial-gradient(circle, rgba(164,120,100,0.08) 0%, transparent 70%)',
            filter: 'blur(30px)',
          }}
        />
      </div>

      <div className="relative z-10 flex flex-col gap-4">
        {/* Title */}
        <div className="flex flex-col gap-1 border-b border-[color:var(--border-default)]/60 pb-3">
          <span className="text-[9px] font-mono font-bold tracking-[0.25em] text-[color:var(--accent)] uppercase">
            Workspace Init
          </span>
          <h2 className="text-base font-extrabold tracking-tight text-[color:var(--text-primary)]">
            Personalize Your Voice Pipeline
          </h2>
          <p className="text-[11px] font-mono text-[color:var(--text-secondary)] leading-relaxed mt-0.5">
            Configure your AI dictionary and output layout before dictating.
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-3 text-[10px] font-mono text-red-400">
            ● {error}
          </div>
        )}

        {success ? (
          <div className="flex flex-col items-center justify-center py-8 text-center animate-pulse">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-lg font-bold font-sans">
              ✓
            </div>
            <span className="mt-3 text-[10px] font-mono uppercase tracking-widest text-emerald-400">
              Workspace customized!
            </span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            
            {/* Question 1: Name */}
            <div className="flex flex-col gap-2">
              <label htmlFor="onbName" className="text-[9px] font-mono font-bold uppercase tracking-wider text-[color:var(--text-secondary)]">
                1. What should we call you?
              </label>
              <input
                id="onbName"
                type="text"
                required
                maxLength={24}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={initialEmail.split('@')[0]}
                className="w-full rounded-lg border border-[color:var(--border-default)] bg-[color:var(--bg-primary)] px-3.5 py-2.5 font-mono text-xs text-[color:var(--text-primary)] outline-none focus:border-[color:var(--accent)] transition-colors"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              
              {/* Question 2: Language */}
              <div className="flex flex-col gap-2">
                <label htmlFor="onbLang" className="text-[9px] font-mono font-bold uppercase tracking-wider text-[color:var(--text-secondary)]">
                  2. Capture Language
                </label>
                <select
                  id="onbLang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full rounded-lg border border-[color:var(--border-default)] bg-[color:var(--bg-primary)] px-3.5 py-2.5 font-mono text-[11px] text-[color:var(--text-primary)] outline-none focus:border-[color:var(--accent)] cursor-pointer"
                >
                  <option value="auto">🌐 Auto-detect Language</option>
                  <option value="en">🇺🇸 English</option>
                  <option value="es">🇪🇸 Spanish</option>
                  <option value="fr">🇫🇷 French</option>
                  <option value="de">🇩🇪 German</option>
                  <option value="ja">🇯🇵 Japanese</option>
                </select>
              </div>

              {/* Question 3: Summary Style */}
              <div className="flex flex-col gap-2">
                <label htmlFor="onbStyle" className="text-[9px] font-mono font-bold uppercase tracking-wider text-[color:var(--text-secondary)]">
                  3. Default AI Output
                </label>
                <select
                  id="onbStyle"
                  value={summaryStyle}
                  onChange={(e) => setSummaryStyle(e.target.value)}
                  className="w-full rounded-lg border border-[color:var(--border-default)] bg-[color:var(--bg-primary)] px-3.5 py-2.5 font-mono text-[11px] text-[color:var(--text-primary)] outline-none focus:border-[color:var(--accent)] cursor-pointer"
                >
                  <option value="executive">📊 Technical Summary</option>
                  <option value="checklist">✅ Action Checklist</option>
                  <option value="journal">📝 Reflection Log</option>
                  <option value="raw">🎙️ Clean Transcript</option>
                </select>
              </div>

            </div>

            {/* Question 4: Use Case */}
            <div className="flex flex-col gap-2">
              <label htmlFor="onbUseCase" className="text-[9px] font-mono font-bold uppercase tracking-wider text-[color:var(--text-secondary)]">
                4. Primary Use Case
              </label>
              <select
                id="onbUseCase"
                value={useCase}
                onChange={(e) => setUseCase(e.target.value)}
                className="w-full rounded-lg border border-[color:var(--border-default)] bg-[color:var(--bg-primary)] px-3.5 py-2.5 font-mono text-[11px] text-[color:var(--text-primary)] outline-none focus:border-[color:var(--accent)] cursor-pointer"
              >
                <option value="work">💼 Work Meeting Summaries & Tasks</option>
                <option value="journal">🌿 Personal Reflection & Journaling</option>
                <option value="ideas">💡 Instant Ideas & Creative Capture</option>
                <option value="languages">🎓 Language Dictation & Practice</option>
              </select>
            </div>

            {/* Submit Button */}
            <div className="pt-2 border-t border-[color:var(--border-default)]/60">
              <button
                type="submit"
                disabled={saving || !displayName.trim()}
                className="btn-primary w-full py-3 rounded-lg text-[10px] font-mono font-bold tracking-widest uppercase disabled:opacity-40 disabled:cursor-not-allowed h-10 flex items-center justify-center transition-all duration-200"
              >
                {saving ? 'Saving Profile…' : 'Initialize Account Profile'}
              </button>
            </div>

          </form>
        )}
      </div>
    </section>
  );
}
