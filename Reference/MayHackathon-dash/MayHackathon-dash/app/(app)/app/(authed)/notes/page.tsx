import Link from 'next/link';
import { createSupabaseServerClient } from '@/lib/supabase/server';

// Notes list page. Reads directly from Supabase via the authenticated server
// client (RLS scopes to the current user). The select below is the exact shape
// documented in docs/api-contracts.md — keep them in sync.
export default async function NotesListPage() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('notes')
    .select(
      `
      id,
      title,
      summary,
      note_type,
      status,
      processed_at,
      created_at,
      sessions ( source, duration_seconds, created_at ),
      exports ( id, status, demo_mode, external_url, provider, updated_at )
    `,
    )
    .order('created_at', { ascending: false });

  const notes = (data ?? []) as Array<{
    id: string;
    title: string | null;
    summary: string | null;
    status: string;
    note_type: string;
    created_at: string;
  }>;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-6 py-12">
      <header className="flex items-center justify-between fade-in-up">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-semibold tracking-tight text-text-primary">
            Your notes
          </h1>
          <p className="text-base text-text-secondary">
            Everything you&apos;ve captured.
          </p>
        </div>
        <Link
          href="/app/record"
          className="rounded-lg bg-[color:var(--accent)] px-5 py-2.5 text-sm font-semibold text-white hover:brightness-110 transition-all duration-200 shadow-sm hover:shadow-[0_0_18px_rgba(164,120,100,0.35)] active:scale-95"
        >
          + New note
        </Link>
      </header>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-error bg-error/10 px-4 py-3 text-sm text-text-primary fade-in"
        >
          Failed to load notes: {error.message}
        </div>
      ) : !notes || notes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border-default bg-bg-elevated/40 px-6 py-16 text-center fade-in-up delay-100">
          <p className="text-base font-medium text-text-primary">
            Your notes will appear here.
          </p>
          <p className="mt-1 text-sm text-text-secondary">
            Head to{' '}
            <Link href="/app/record" className="text-[color:var(--accent)] hover:underline transition-colors">
              Record
            </Link>{' '}
            to capture your first voice note.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {notes.map((note, index) => (
            <li
              key={note.id}
              className="note-card-enter"
              style={{ animationDelay: `${index * 60}ms` }}
            >
              <Link
                href={`/app/notes/${note.id}`}
                className="group block rounded-xl border border-border-default bg-bg-elevated p-5 transition-all duration-250 hover:border-[color:var(--border-accent)] hover:bg-bg-subtle hover:shadow-[var(--shadow-card-hover)] hover:-translate-y-[1px]"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex flex-col gap-1 min-w-0">
                    <h2 className="text-base font-semibold text-text-primary truncate group-hover:text-[color:var(--accent-text)] transition-colors duration-200">
                      {note.title || 'Untitled note'}
                    </h2>
                    <p className="line-clamp-2 text-sm text-text-secondary leading-relaxed">
                      {note.summary || 'No summary yet.'}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-wider border ${
                    note.status === 'processed'
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                      : note.status === 'processing'
                      ? 'border-[color:var(--accent)]/30 bg-[color:var(--accent)]/10 text-[color:var(--accent-text)]'
                      : 'border-border-default bg-bg-subtle text-text-muted'
                  }`}>
                    {note.status}
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-3 text-xs text-text-muted font-mono">
                  <span className="uppercase tracking-wider text-[10px]">{note.note_type}</span>
                  <span className="opacity-40">·</span>
                  <time dateTime={note.created_at}>
                    {new Date(note.created_at).toLocaleString()}
                  </time>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
