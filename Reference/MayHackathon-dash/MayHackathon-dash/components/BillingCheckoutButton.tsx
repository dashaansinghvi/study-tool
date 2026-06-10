'use client';

import { useState } from 'react';

// Tiny client button that hits POST /api/billing/checkout, then redirects
// the browser to the returned Stripe Checkout URL. Disabled state is driven
// from the server (Stripe-not-configured) so the user can't kick off a
// doomed request.
export default function BillingCheckoutButton({
  disabled,
  label,
}: {
  disabled?: boolean;
  label: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/billing/checkout', { method: 'POST' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.error?.message ?? `Checkout failed (${res.status}).`);
      }
      if (typeof json?.url !== 'string') {
        throw new Error('Checkout response missing URL.');
      }
      window.location.href = json.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed.');
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={start}
        disabled={disabled || busy}
        title={
          disabled
            ? 'Stripe is not configured yet.'
            : busy
              ? 'Redirecting…'
              : undefined
        }
        className="inline-flex w-full items-center justify-center rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200 sm:w-auto"
      >
        {busy ? 'Redirecting…' : label}
      </button>
      {error && (
        <p
          role="alert"
          className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
        >
          {error}
        </p>
      )}
    </div>
  );
}
