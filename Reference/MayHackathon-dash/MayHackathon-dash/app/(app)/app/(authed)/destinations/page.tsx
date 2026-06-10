import Link from 'next/link';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import DestinationsManager, { type Destination } from '@/components/DestinationsManager';

// Destinations management page. Reads via direct Supabase (RLS-scoped).
// The select mirrors docs/api-contracts.md → "Destinations".
export default async function DestinationsPage() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('destinations')
    .select(
      'id, provider, name, destination_type, external_id, is_default, default_export_mode, connected_account_id, settings, created_at, updated_at',
    )
    .order('is_default', { ascending: false })
    .order('name', { ascending: true });

  const destinations = (data ?? []) as Destination[];

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-6 py-12">
      <header className="flex flex-col gap-2">
        <Link
          href="/app/notes"
          className="text-sm text-text-secondary hover:text-text-primary transition-colors"
        >
          ← Notes
        </Link>
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-3xl font-semibold tracking-tight text-text-primary">
              Destinations
            </h1>
            <p className="text-base text-text-secondary">
              Connect Notion in{' '}
              <Link
                href="/app/extensions"
                className="underline hover:text-text-primary transition-colors"
              >
                Extensions
              </Link>
              , then search or paste a page / database you granted VoiceBridge
              access to. Set one as default to enable automatic export of
              confirmed voice notes.
            </p>
          </div>
        </div>
      </header>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-error bg-error/10 px-4 py-3 text-sm text-text-primary"
        >
          Failed to load destinations: {error.message}
        </div>
      ) : (
        <DestinationsManager initial={destinations ?? []} />
      )}
    </main>
  );
}
