'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

type Profile = {
  display_name: string;
  onboarded_at: string;
  plan: 'free' | 'pro';
};

type Destination = {
  id: string;
  name: string;
  is_default: boolean;
  destination_type: 'page' | 'database';
};

export default function SettingsPage() {
  const router = useRouter();
  
  // Profile & System States
  const [profile, setProfile] = useState<Profile | null>(null);
  const [userEmail, setUserEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  
  // Integration Pipeline status fetched from destinations API
  const [defaultDest, setDefaultDest] = useState<Destination | null>(null);
  const [notionConnected, setNotionConnected] = useState(false);

  // Preference States (Synced directly to Local Storage)
  const [showGreeting, setShowGreeting] = useState(true);
  const [transcriptionLang, setTranscriptionLang] = useState('auto');
  const [summaryStyle, setSummaryStyle] = useState('executive');
  const [autoProcess, setAutoProcess] = useState(false);

  // ── Fetch Profile & Integration Data ──────────────────────────────────────
  useEffect(() => {
    async function loadData() {
      try {
        // 1. Fetch Profile Info
        const profileRes = await fetch('/api/me');
        if (!profileRes.ok) throw new Error('Failed to load profile.');
        const profileData = await profileRes.json();
        
        if (profileData.profile) {
          setProfile(profileData.profile);
          setDisplayName(profileData.profile.display_name || '');
        }
        if (profileData.user) {
          setUserEmail(profileData.user.email || '');
        }

        // 2. Fetch Destinations list to compute active integration status
        const destRes = await fetch('/api/destinations');
        if (destRes.ok) {
          const destData = await destRes.json();
          const list = destData.destinations as Destination[];
          const defaultTarget = list.find((d) => d.is_default);
          
          if (defaultTarget) {
            setDefaultDest(defaultTarget);
            setNotionConnected(true);
          } else if (list.length > 0) {
            setNotionConnected(true);
          }
        }
      } catch (err: any) {
        setErrorMessage(err.message || 'Error loading profile settings.');
      } finally {
        setLoading(false);
      }
    }
    loadData();

    // Load Local Storage Sync Preferences
    if (typeof window !== 'undefined') {
      const savedGreeting = localStorage.getItem('voicebridge-show-greeting');
      if (savedGreeting !== null) {
        setShowGreeting(savedGreeting === 'true');
      }

      const savedLang = localStorage.getItem('voicebridge-model-language');
      if (savedLang) {
        setTranscriptionLang(savedLang);
      }

      const savedStyle = localStorage.getItem('voicebridge-summary-style');
      if (savedStyle) {
        setSummaryStyle(savedStyle);
      }

      const savedAuto = localStorage.getItem('voicebridge-auto-process');
      if (savedAuto !== null) {
        setAutoProcess(savedAuto === 'true');
      }
    }
  }, []);

  // ── Handle Save Profile Display Name ───────────────────────────────────────
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim() || saving) return;

    setSaving(true);
    setSaveStatus('idle');
    setErrorMessage('');

    try {
      const res = await fetch('/api/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ display_name: displayName.trim() }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message || 'Failed to update profile name.');

      setSaveStatus('success');
      if (json.profile) {
        setProfile(json.profile);
      }
      
      // Dynamic header refresh trigger in Next.js Layout
      router.refresh();
      
      setTimeout(() => setSaveStatus('idle'), 2500);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to update profile name.');
      setSaveStatus('error');
    } finally {
      setSaving(false);
    }
  };

  // ── Sync Changes to Local Storage ──────────────────────────────────────────
  const handleGreetingChange = (checked: boolean) => {
    setShowGreeting(checked);
    if (typeof window !== 'undefined') {
      localStorage.setItem('voicebridge-show-greeting', checked ? 'true' : 'false');
    }
  };

  const handleLanguageChange = (lang: string) => {
    setTranscriptionLang(lang);
    if (typeof window !== 'undefined') {
      localStorage.setItem('voicebridge-model-language', lang);
    }
  };

  const handleStyleChange = (style: string) => {
    setSummaryStyle(style);
    if (typeof window !== 'undefined') {
      localStorage.setItem('voicebridge-summary-style', style);
    }
  };

  const handleAutoProcessChange = (checked: boolean) => {
    setAutoProcess(checked);
    if (typeof window !== 'undefined') {
      localStorage.setItem('voicebridge-auto-process', checked ? 'true' : 'false');
    }
  };

  if (loading) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center p-6 relative min-h-[calc(100vh-8rem)]">
        <div className="flex flex-col items-center gap-3">
          <svg className="h-6 w-6 text-[color:var(--accent)] animate-spin" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle className="opacity-20" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-80" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[color:var(--text-muted)]">Loading settings console...</span>
        </div>
      </main>
    );
  }

  // Determine displayed fallbacks
  const displayUserEmail = userEmail || 'Not authenticated';

  return (
    <main className="flex flex-1 flex-col items-center p-6 relative min-h-[calc(100vh-8rem)] mx-auto w-full max-w-4xl">
      
      {/* Decorative Gradient Accent Halo */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div
          className="absolute left-1/2 top-1/3 -translate-x-1/2 rounded-full"
          style={{
            width: 480,
            height: 480,
            background: 'radial-gradient(circle, rgba(164,120,100,0.05) 0%, transparent 72%)',
            filter: 'blur(55px)',
          }}
        />
      </div>

      <div className="relative z-10 w-full max-w-2xl flex flex-col gap-6 animate-fade-in pb-12">
        
        {/* Header Eyebrow */}
        <div className="flex flex-col gap-1 border-b border-[color:var(--border-default)] pb-4">
          <span className="text-[10px] font-mono font-bold tracking-[0.25em] text-[color:var(--accent)] uppercase">Configuration</span>
          <h1 className="text-2xl font-extrabold tracking-tight text-[color:var(--text-primary)]">Control Console</h1>
          <p className="text-xs text-[color:var(--text-secondary)] font-mono leading-relaxed mt-0.5">
            Refine voice metrics, customize AI summary layouts, and manage integration databases.
          </p>
        </div>

        {errorMessage && (
          <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-4 text-[11px] font-mono text-red-400">
            ● Error: {errorMessage}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6">

          {/* ── Section 1: User Profile Settings ────────────────────────────── */}
          <section className="rounded-xl border border-[color:var(--border-default)] bg-[color:var(--bg-elevated)]/50 backdrop-blur-sm p-5 flex flex-col gap-4 relative">
            <div className="flex justify-between items-center border-b border-[color:var(--border-default)]/60 pb-2.5">
              <span className="font-bold text-[color:var(--text-primary)] uppercase tracking-widest font-mono text-[10px]">User Profile Card</span>
              <span className="text-[8px] font-mono uppercase font-bold tracking-widest px-2 py-0.5 rounded border border-[color:var(--border-default)] bg-[color:var(--bg-subtle)] text-[color:var(--text-muted)]">Active Session</span>
            </div>

            <form onSubmit={handleSaveProfile} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                <div className="flex flex-col gap-2">
                  <label htmlFor="displayNameInput" className="text-[9px] font-mono font-bold uppercase tracking-wider text-[color:var(--text-secondary)]">
                    Display Name
                  </label>
                  <div className="relative flex items-center">
                    <input
                      id="displayNameInput"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      maxLength={24}
                      required
                      placeholder="Enter display name"
                      className="w-full rounded-lg border border-[color:var(--border-default)] bg-[color:var(--bg-primary)] px-3.5 py-2.5 font-mono text-sm text-[color:var(--text-primary)] outline-none focus:border-[color:var(--accent)] transition-colors"
                    />
                    <span className="absolute right-3 text-[8px] bg-[color:var(--accent)]/15 text-[color:var(--accent)] px-1.5 py-0.5 rounded font-extrabold tracking-widest uppercase select-none scale-90">
                      {profile?.plan === 'pro' ? 'Pro Tier' : 'Free'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <label className="text-[9px] font-mono font-bold uppercase tracking-wider text-[color:var(--text-muted)]">
                    Registered Email
                  </label>
                  <div className="w-full rounded-lg border border-[color:var(--border-default)] bg-[color:var(--bg-primary)]/40 px-3.5 py-2.5 font-mono text-sm text-[color:var(--text-muted)] select-all truncate">
                    {displayUserEmail}
                  </div>
                </div>

              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[color:var(--border-default)]/60">
                <span className="text-[9px] font-mono text-[color:var(--text-muted)]">
                  Updates profile display badges throughout desktop & mobile navigation headers.
                </span>
                <button
                  type="submit"
                  disabled={saving || !displayName.trim()}
                  className="btn-primary px-5 py-1.5 rounded-lg text-[10px] font-mono font-bold tracking-widest uppercase disabled:opacity-40 disabled:cursor-not-allowed min-h-0 h-8 flex items-center justify-center transition-all duration-200"
                >
                  {saving ? 'Saving…' : saveStatus === 'success' ? 'Saved!' : 'Save changes'}
                </button>
              </div>
            </form>
          </section>


          {/* ── Section 2: Transcription & AI Formatting Customization ────────── */}
          <section className="rounded-xl border border-[color:var(--border-default)] bg-[color:var(--bg-elevated)]/50 backdrop-blur-sm p-5 flex flex-col gap-4">
            <div className="flex justify-between items-center border-b border-[color:var(--border-default)]/60 pb-2.5">
              <span className="font-bold text-[color:var(--text-primary)] uppercase tracking-widest font-mono text-[10px]">Transcription & AI Settings</span>
              <span className="text-[8px] font-mono uppercase font-bold tracking-widest px-2 py-0.5 rounded border border-[color:var(--border-default)] bg-[color:var(--bg-subtle)] text-[color:var(--text-muted)]">Voice Engine</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              
              {/* Language Selection */}
              <div className="flex flex-col gap-2">
                <label htmlFor="languageSelect" className="text-[9px] font-mono font-bold uppercase tracking-wider text-[color:var(--text-secondary)]">
                  Transcription Language
                </label>
                <select
                  id="languageSelect"
                  value={transcriptionLang}
                  onChange={(e) => handleLanguageChange(e.target.value)}
                  className="w-full rounded-lg border border-[color:var(--border-default)] bg-[color:var(--bg-primary)] px-3.5 py-2.5 font-mono text-xs text-[color:var(--text-primary)] outline-none focus:border-[color:var(--accent)] cursor-pointer"
                >
                  <option value="auto">🌐 Auto-detect Language</option>
                  <option value="en">🇺🇸 English (US/UK)</option>
                  <option value="es">🇪🇸 Spanish (Español)</option>
                  <option value="fr">🇫🇷 French (Français)</option>
                  <option value="de">🇩🇪 German (Deutsch)</option>
                  <option value="ja">🇯🇵 Japanese (日本語)</option>
                </select>
                <span className="text-[9px] font-mono text-[color:var(--text-muted)] leading-tight">
                  Tells the transcriber which language dictionary to prioritize.
                </span>
              </div>

              {/* AI Summary Style Selector */}
              <div className="flex flex-col gap-2">
                <label htmlFor="styleSelect" className="text-[9px] font-mono font-bold uppercase tracking-wider text-[color:var(--text-secondary)]">
                  AI Summary Format
                </label>
                <select
                  id="styleSelect"
                  value={summaryStyle}
                  onChange={(e) => handleStyleChange(e.target.value)}
                  className="w-full rounded-lg border border-[color:var(--border-default)] bg-[color:var(--bg-primary)] px-3.5 py-2.5 font-mono text-xs text-[color:var(--text-primary)] outline-none focus:border-[color:var(--accent)] cursor-pointer"
                >
                  <option value="executive">📊 Executive Technical Summary</option>
                  <option value="checklist">✅ Action-Oriented Checklist</option>
                  <option value="journal">📝 Personal Journal Entry</option>
                  <option value="raw">🎙️ Clean Transcript & Key Points</option>
                </select>
                <span className="text-[9px] font-mono text-[color:var(--text-muted)] leading-tight">
                  Selects the core markdown structure for voice notes.
                </span>
              </div>

            </div>

            <div className="pt-2 border-t border-[color:var(--border-default)]/60 flex items-center justify-between">
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[color:var(--text-secondary)]">
                  Auto-Process on Stop
                </span>
                <span className="text-[9px] font-mono text-[color:var(--text-muted)]">
                  Skip confirmation stage and submit notes immediately when speaking ends.
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleAutoProcessChange(!autoProcess)}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out outline-none
                  ${autoProcess ? 'bg-[color:var(--accent)]' : 'bg-[color:var(--border-default)]'}`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out
                    ${autoProcess ? 'translate-x-4' : 'translate-x-0'}`}
                />
              </button>
            </div>
          </section>


          {/* ── Section 3: Integration Pipeline status ────────────────────────── */}
          <section className="rounded-xl border border-[color:var(--border-default)] bg-[color:var(--bg-elevated)]/50 backdrop-blur-sm p-5 flex flex-col gap-4">
            <div className="flex justify-between items-center border-b border-[color:var(--border-default)]/60 pb-2.5">
              <span className="font-bold text-[color:var(--text-primary)] uppercase tracking-widest font-mono text-[10px]">Integration Pipeline Status</span>
              <span className="text-[8px] font-mono uppercase font-bold tracking-widest px-2 py-0.5 rounded border border-[color:var(--border-default)] bg-[color:var(--bg-subtle)] text-[color:var(--text-muted)]">Notion Mappings</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              
              <div className="flex items-center gap-3 rounded-lg border border-[color:var(--border-default)]/60 bg-[color:var(--bg-primary)]/30 p-3">
                <div className={`flex h-8 w-8 items-center justify-center rounded-lg border font-mono text-[10px] font-bold uppercase
                  ${notionConnected 
                    ? 'border-emerald-500/20 bg-emerald-500/5 text-emerald-500' 
                    : 'border-zinc-500/20 bg-zinc-500/5 text-[color:var(--text-muted)]'}`}>
                  N
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-[color:var(--text-secondary)]">Notion Connection</span>
                  <span className="text-[10px] font-mono font-bold text-[color:var(--text-primary)]">
                    {notionConnected ? 'Connected Workspace' : 'Disconnected'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-lg border border-[color:var(--border-default)]/60 bg-[color:var(--bg-primary)]/30 p-3">
                <div className={`flex h-8 w-8 items-center justify-center rounded-lg border font-mono text-[10px] font-bold uppercase
                  ${defaultDest 
                    ? 'border-emerald-500/20 bg-emerald-500/5 text-emerald-500' 
                    : 'border-amber-500/20 bg-amber-500/5 text-amber-500 animate-pulse'}`}>
                  {defaultDest?.destination_type === 'database' ? 'DB' : 'PG'}
                </div>
                <div className="flex flex-col gap-0.5 truncate">
                  <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-[color:var(--text-secondary)]">Default Target</span>
                  <span className="text-[10px] font-mono font-bold text-[color:var(--text-primary)] truncate">
                    {defaultDest ? defaultDest.name : 'Pipeline Offline'}
                  </span>
                </div>
              </div>

            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[color:var(--border-default)]/60">
              <span className="text-[9px] font-mono text-[color:var(--text-muted)]">
                Spoken notes route automatically into your default target Notion database.
              </span>
              <div className="flex gap-2">
                <Link
                  href="/app/extensions"
                  className="btn-secondary px-3 py-1 rounded-md text-[9px] font-mono uppercase tracking-widest min-h-0 h-7 flex items-center justify-center cursor-pointer"
                >
                  Manage Connection
                </Link>
                <Link
                  href="/app/destinations"
                  className="btn-secondary px-3 py-1 rounded-md text-[9px] font-mono uppercase tracking-widest min-h-0 h-7 flex items-center justify-center cursor-pointer"
                >
                  Map targets
                </Link>
              </div>
            </div>
          </section>


          {/* ── Section 4: General Preferences & Billing ───────────────────────── */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Preferences Switch panel */}
            <div className="rounded-xl border border-[color:var(--border-default)] bg-[color:var(--bg-elevated)]/50 backdrop-blur-sm p-5 flex flex-col gap-4">
              <div className="flex justify-between items-center border-b border-[color:var(--border-default)]/60 pb-2.5">
                <span className="font-bold text-[color:var(--text-primary)] uppercase tracking-widest font-mono text-[10px]">Dashboard Display</span>
                <span className="text-[8px] font-mono uppercase font-bold tracking-widest px-2 py-0.5 rounded border border-[color:var(--border-default)] bg-[color:var(--bg-subtle)] text-[color:var(--text-muted)]">System UX</span>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[color:var(--text-secondary)]">
                    Greeting Banners
                  </span>
                  <span className="text-[9px] font-mono text-[color:var(--text-muted)]">
                    Show dynamic greeting upon opening app.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleGreetingChange(!showGreeting)}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out outline-none
                    ${showGreeting ? 'bg-[color:var(--accent)]' : 'bg-[color:var(--border-default)]'}`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out
                      ${showGreeting ? 'translate-x-4' : 'translate-x-0'}`}
                  />
                </button>
              </div>
            </div>

            {/* Billing Block */}
            <div className="rounded-xl border border-[color:var(--border-default)] bg-[color:var(--bg-elevated)]/50 backdrop-blur-sm p-5 flex flex-col gap-4">
              <div className="flex justify-between items-center border-b border-[color:var(--border-default)]/60 pb-2.5">
                <span className="font-bold text-[color:var(--text-primary)] uppercase tracking-widest font-mono text-[10px]">Subscription Allowance</span>
                <span className="text-[8px] font-mono uppercase font-bold tracking-widest px-2 py-0.5 rounded border border-[color:var(--border-default)] bg-[color:var(--bg-subtle)] text-[color:var(--text-muted)]">Billing</span>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[color:var(--text-secondary)]">
                    Plan: <span className="text-[color:var(--accent)] font-extrabold">{profile?.plan === 'pro' ? 'Pro Tier' : 'Free Trial'}</span>
                  </span>
                  <span className="text-[9px] font-mono text-[color:var(--text-muted)]">
                    Allows robust summaries and sync options.
                  </span>
                </div>
                <Link
                  href="/app/billing"
                  className="btn-primary px-3 py-1.5 rounded-lg text-[9px] font-mono font-bold uppercase tracking-widest min-h-0 h-8 flex items-center justify-center cursor-pointer"
                >
                  Upgrade Details
                </Link>
              </div>
            </div>

          </section>

        </div>
        
        {/* Footer info brand */}
        <div className="text-center font-mono text-[8px] tracking-[0.3em] uppercase text-[color:var(--text-muted)] mt-4">
          VoiceBridge OS · Secure SSL Console Pipeline
        </div>

      </div>
    </main>
  );
}
