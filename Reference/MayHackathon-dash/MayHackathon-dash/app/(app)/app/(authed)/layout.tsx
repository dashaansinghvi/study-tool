import Link from 'next/link';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import MobileNav from '@/components/MobileNav';
import ThemeToggleCompact from '@/components/ThemeToggleCompact';
import ActiveNavLink from '@/components/ActiveNavLink';
import NamePromptModal from '@/components/NamePromptModal';

async function signOut() {
  'use server';
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect('/login');
}

export default async function AuthedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name, onboarded_at')
    .eq('id', user.id)
    .maybeSingle();

  // Not onboarded yet — bounce to onboarding.
  if (!profile?.onboarded_at) redirect('/app/onboarding');

  // Check if name is missing or a generic placeholder
  const rawDisplayName = profile?.display_name || '';
  const isPlaceholder =
    !rawDisplayName.trim() ||
    rawDisplayName.toLowerCase() === 'demo' ||
    rawDisplayName.toLowerCase() === 'demo user' ||
    rawDisplayName.toLowerCase() === 'user demo';

  // Fallback to a customized email prefix if no proper name is set yet,
  // to avoid showing a hardcoded name that isn't theirs.
  let displayName = isPlaceholder
    ? user.email?.split('@')[0] || 'User'
    : rawDisplayName;

  return (
    <div className="flex min-h-full flex-1 flex-col">
      {/* Desktop navigation */}
      <header className="hidden sticky top-0 z-50 glass-nav md:block">
        <nav className="mx-auto flex w-full max-w-[85rem] items-center justify-between px-6 py-3">
          {/* Logo — same SVG as homepage, links to /app/record */}
          <Link href="/app/record" className="flex items-center gap-2 hover:opacity-90 transition-opacity">
            <Image
              src="/logo/voicebridge-logo-primary.svg"
              alt="VoiceBridge"
              width={168}
              height={24}
              priority
              className="theme-logo-light h-6 w-auto"
            />
            <Image
              src="/logo/voicebridge-logo-dark-theme.svg"
              alt="VoiceBridge"
              width={168}
              height={24}
              priority
              className="theme-logo-dark h-6 w-auto"
            />
          </Link>

          <div className="flex items-center gap-5">
            <ActiveNavLink href="/app/record" exact>Record</ActiveNavLink>
            <ActiveNavLink href="/app/notes">Notes</ActiveNavLink>
            <ActiveNavLink href="/app/destinations">Destinations</ActiveNavLink>
            <ActiveNavLink href="/app/extensions">Extensions</ActiveNavLink>
            <ActiveNavLink href="/app/billing">Billing</ActiveNavLink>
            <ActiveNavLink href="/app/settings">Settings</ActiveNavLink>

            {/* Premium Personalized Profile Badge */}
            {displayName && (
              <div
                className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full border border-[color:var(--border-default)] bg-[color:var(--bg-elevated)]/60 text-xs font-mono select-none"
                title={user.email ?? ''}
              >
                <div className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-tr from-[color:var(--accent)] to-[color:var(--border-accent)] text-[9px] font-extrabold text-white uppercase font-sans">
                  {displayName.charAt(0)}
                </div>
                <span className="text-[10px] text-[color:var(--text-primary)] font-bold tracking-wide">
                  {displayName}
                </span>
                <span className="text-[7.5px] bg-[color:var(--accent)]/15 text-[color:var(--accent)] px-1.5 py-0.5 rounded font-extrabold tracking-widest uppercase scale-90 origin-right">
                  Pro
                </span>
              </div>
            )}

            <ThemeToggleCompact />

            <form action={signOut}>
              <button
                type="submit"
                className="btn-secondary px-3 py-1.5 rounded-md text-[10px] font-mono uppercase tracking-widest min-h-0 h-8 flex items-center justify-center"
              >
                Sign out
              </button>
            </form>
          </div>
        </nav>
      </header>

      {/* Compact mobile header with brand + settings + sign out */}
      <header className="flex items-center justify-between sticky top-0 z-50 glass-nav px-4 py-3 md:hidden">
        <Link href="/app/record" className="flex items-center gap-2 hover:opacity-90 transition-opacity">
          <Image
            src="/logo/voicebridge-logo-primary.svg"
            alt="VoiceBridge"
            width={168}
            height={24}
            priority
            className="theme-logo-light h-6 w-auto"
          />
          <Image
            src="/logo/voicebridge-logo-dark-theme.svg"
            alt="VoiceBridge"
            width={168}
            height={24}
            priority
            className="theme-logo-dark h-6 w-auto"
          />
        </Link>
        <div className="flex items-center gap-2">
          {displayName && (
            <div
              className="flex h-6.5 w-6.5 items-center justify-center rounded-full bg-gradient-to-tr from-[color:var(--accent)] to-[color:var(--border-accent)] text-[10px] font-bold text-white uppercase font-sans"
              title={displayName}
              style={{ width: '24px', height: '24px' }}
            >
              {displayName.charAt(0)}
            </div>
          )}
          <ThemeToggleCompact />
          <Link
            href="/app/settings"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-[color:var(--border-default)] bg-[color:var(--bg-elevated)] text-[color:var(--text-secondary)] transition-all duration-200 hover:text-[color:var(--text-primary)] hover:border-[color:var(--border-hover)] cursor-pointer"
            aria-label="Settings"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </Link>
          <form action={signOut}>
            <button
              type="submit"
              className="btn-secondary px-2 py-1 rounded-md text-[9px] font-mono uppercase tracking-widest min-h-0 h-8 flex items-center justify-center"
            >
              Out
            </button>
          </form>
        </div>
      </header>

      {/* Content area — reserve room for the mobile bottom nav */}
      <div className="flex flex-1 flex-col pb-20 md:pb-0">{children}</div>

      <MobileNav />
      <NamePromptModal currentName={profile?.display_name} />
    </div>
  );
}
