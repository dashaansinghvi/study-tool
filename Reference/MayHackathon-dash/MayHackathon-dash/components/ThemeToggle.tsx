'use client';

import { useTheme } from './ThemeProvider';

// Canonical compact theme toggle for both /app/* headers and the
// public landing / auth pages. `variant`:
//   - 'inline'  → renders in-flow; use inside a header bar.
//   - 'fixed'   → pins to top-right; use on standalone auth pages that
//                 don't have their own header bar (login, register,
//                 reset-password, update-password).
//
// All styling uses the existing CSS theme variables so it matches both
// the landing visual identity and the app shell.
export default function ThemeToggle({
  variant = 'inline',
  className = '',
}: {
  variant?: 'inline' | 'fixed';
  className?: string;
}) {
  const { theme, setTheme } = useTheme();
  const isDark = theme === 'dark';
  const positional =
    variant === 'fixed' ? 'fixed top-4 right-4 z-50' : '';

  return (
    <button
      type="button"
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setTheme(isDark ? 'light' : 'dark');
      }}
      className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-[color:var(--border-default)] bg-[color:var(--bg-elevated)] text-[color:var(--text-secondary)] transition-all duration-200 hover:border-[color:var(--border-hover)] hover:text-[color:var(--text-primary)] ${positional} ${className}`.trim()}
    >
      {isDark ? (
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="5" />
          <line x1="12" y1="1" x2="12" y2="3" />
          <line x1="12" y1="21" x2="12" y2="23" />
          <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
          <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
          <line x1="1" y1="12" x2="3" y2="12" />
          <line x1="21" y1="12" x2="23" y2="12" />
          <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
          <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
        </svg>
      ) : (
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      )}
    </button>
  );
}
