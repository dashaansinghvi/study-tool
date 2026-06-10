'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import ThemeToggleCompact from './ThemeToggleCompact';

export default function MarketingHeader() {
  const pathname = usePathname();

  const getLinkClass = (href: string) => {
    const isActive = pathname === href;
    return `text-xs font-mono uppercase tracking-widest transition-all duration-200 relative py-1 ${
      isActive
        ? 'text-[color:var(--accent)] font-bold'
        : 'text-[color:var(--text-secondary)] hover:text-[color:var(--text-primary)]'
    }`;
  };

  const getMobileLinkClass = (href: string) => {
    const isActive = pathname === href;
    return `transition-all duration-200 py-0.5 px-2 rounded-md ${
      isActive
        ? 'text-[color:var(--accent)] font-bold bg-[color:var(--accent)]/5 border border-[color:var(--border-accent)]/10'
        : 'text-[color:var(--text-secondary)] hover:text-[color:var(--text-primary)]'
    }`;
  };

  return (
    <header className="glass-nav sticky top-0 z-50">
      <nav className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-3.5">
        <Link href="/" className="flex items-center gap-2.5 hover:opacity-90 transition-opacity">
          {/* Light theme logo */}
          <Image
            src="/logo/voicebridge-logo-primary.svg"
            alt="VoiceBridge"
            width={252}
            height={36}
            priority
            className="theme-logo-light h-9 w-auto"
          />
          {/* Dark theme logo */}
          <Image
            src="/logo/voicebridge-logo-dark-theme.svg"
            alt="VoiceBridge"
            width={252}
            height={36}
            priority
            className="theme-logo-dark h-9 w-auto"
          />
        </Link>
        <div className="hidden md:flex items-center gap-10">
          <Link href="/how-it-works" className={getLinkClass('/how-it-works')}>
            How It Works
            {pathname === '/how-it-works' && (
              <span className="absolute bottom-[-4px] left-0 right-0 h-[2px] bg-[color:var(--accent)] rounded-full animate-fade-in shadow-[0_0_8px_var(--accent)]" />
            )}
          </Link>
          <Link href="/compare" className={getLinkClass('/compare')}>
            Compare
            {pathname === '/compare' && (
              <span className="absolute bottom-[-4px] left-0 right-0 h-[2px] bg-[color:var(--accent)] rounded-full animate-fade-in shadow-[0_0_8px_var(--accent)]" />
            )}
          </Link>
          <Link href="/pricing" className={getLinkClass('/pricing')}>
            Pricing
            {pathname === '/pricing' && (
              <span className="absolute bottom-[-4px] left-0 right-0 h-[2px] bg-[color:var(--accent)] rounded-full animate-fade-in shadow-[0_0_8px_var(--accent)]" />
            )}
          </Link>
          <Link href="/faq" className={getLinkClass('/faq')}>
            FAQ
            {pathname === '/faq' && (
              <span className="absolute bottom-[-4px] left-0 right-0 h-[2px] bg-[color:var(--accent)] rounded-full animate-fade-in shadow-[0_0_8px_var(--accent)]" />
            )}
          </Link>
        </div>
        <div className="flex items-center gap-3 sm:gap-4">
          <Link
            href="/login"
            className="btn-secondary px-4 py-1.5 rounded-md text-[10px] font-mono uppercase tracking-widest min-h-0 h-8 flex items-center justify-center"
          >
            Connect
          </Link>
          <div className="h-4 w-px bg-[color:var(--border-default)]" />
          <ThemeToggleCompact />
        </div>
      </nav>
      {/* Mobile nav links banner */}
      <div className="md:hidden flex justify-around py-2 border-t border-[color:var(--border-default)] bg-[color:var(--bg-elevated)] text-[9px] font-mono uppercase tracking-widest">
        <Link href="/how-it-works" className={getMobileLinkClass('/how-it-works')}>
          How
        </Link>
        <Link href="/compare" className={getMobileLinkClass('/compare')}>
          Compare
        </Link>
        <Link href="/pricing" className={getMobileLinkClass('/pricing')}>
          Pricing
        </Link>
        <Link href="/faq" className={getMobileLinkClass('/faq')}>
          FAQ
        </Link>
      </div>
    </header>
  );
}

