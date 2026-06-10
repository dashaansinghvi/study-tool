'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

function IconRecord({ active }: { active: boolean }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={active ? 2 : 1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle
        cx="12"
        cy="12"
        r="6"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.15 : 0}
      />
      <circle cx="12" cy="12" r="3" fill="currentColor" />
      {active && <circle cx="12" cy="12" r="9" strokeDasharray="2 4" />}
    </svg>
  );
}

function IconNotes({ active }: { active: boolean }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={active ? 2 : 1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect
        x="5"
        y="3"
        width="14"
        height="18"
        rx="2"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.1 : 0}
      />
      <line x1="9" y1="8" x2="15" y2="8" />
      <line x1="9" y1="12" x2="15" y2="12" />
      <line x1="9" y1="16" x2="12" y2="16" />
    </svg>
  );
}

function IconDestinations({ active }: { active: boolean }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={active ? 2 : 1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path
        d="M3 9l9-6 9 6v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.1 : 0}
      />
      <path d="M9 22V12h6v10" />
    </svg>
  );
}

function IconExtensions({ active }: { active: boolean }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={active ? 2 : 1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path
        d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 17l-6.2 4.3 2.4-7.4L2 9.4h7.6z"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.12 : 0}
      />
    </svg>
  );
}

function IconBilling({ active }: { active: boolean }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={active ? 2 : 1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect
        x="3"
        y="6"
        width="18"
        height="13"
        rx="2"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.1 : 0}
      />
      <line x1="3" y1="11" x2="21" y2="11" />
      <line x1="7" y1="15" x2="11" y2="15" />
    </svg>
  );
}

function NavItem({
  href,
  label,
  icon: Icon,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ active: boolean }>;
}) {
  const pathname = usePathname();
  const isActive =
    pathname === href ||
    (href !== '/app/record' && pathname?.startsWith(href));

  return (
    <Link
      href={href}
      className={`mobile-nav-item ${isActive ? 'active' : ''}`}
      aria-current={isActive ? 'page' : undefined}
    >
      <Icon active={!!isActive} />
      <span
        className="text-[9px] font-mono uppercase tracking-wider transition-colors"
        style={{
          color: isActive ? 'var(--accent)' : 'var(--text-muted)',
        }}
      >
        {label}
      </span>
    </Link>
  );
}

export default function MobileNav() {
  return (
    <nav
      className="mobile-nav fixed bottom-0 left-0 z-40 flex w-full items-center justify-around px-2 md:hidden"
      style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
      aria-label="App"
    >
      <div className="mx-auto flex w-full max-w-sm items-center justify-around pt-2">
        <NavItem href="/app/record" label="Record" icon={IconRecord} />
        <NavItem href="/app/notes" label="Notes" icon={IconNotes} />
        <NavItem
          href="/app/destinations"
          label="Dest."
          icon={IconDestinations}
        />
        <NavItem
          href="/app/extensions"
          label="Ext."
          icon={IconExtensions}
        />
        <NavItem href="/app/billing" label="Billing" icon={IconBilling} />
      </div>
    </nav>
  );
}
