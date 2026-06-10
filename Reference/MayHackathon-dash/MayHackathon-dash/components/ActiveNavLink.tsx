'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

interface ActiveNavLinkProps {
  href: string;
  children: React.ReactNode;
  /** If true, only matches exact path (not prefix) */
  exact?: boolean;
}

export default function ActiveNavLink({ href, children, exact = false }: ActiveNavLinkProps) {
  const pathname = usePathname();
  const isActive = exact ? pathname === href : pathname === href || pathname?.startsWith(href + '/');

  return (
    <Link
      href={href}
      className={`relative font-mono text-xs uppercase tracking-wider transition-colors duration-200 pb-0.5
        ${isActive
          ? 'text-text-primary'
          : 'text-text-secondary hover:text-text-primary'
        }
      `}
    >
      {children}
      {/* Active underline accent */}
      <span
        className={`absolute -bottom-1 left-0 right-0 h-px rounded-full transition-all duration-300 ${
          isActive
            ? 'bg-[color:var(--accent)] opacity-100 scale-x-100'
            : 'bg-[color:var(--accent)] opacity-0 scale-x-0'
        }`}
        style={{ transformOrigin: 'left' }}
      />
    </Link>
  );
}
