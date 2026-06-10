import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import NoteActions from '@/components/NoteActions';
import InteractiveTasks from '@/components/InteractiveTasks';
import NoteMarkdownActions from '@/components/NoteMarkdownActions';

export const dynamic = 'force-dynamic';

type Params = Promise<{ id: string }>;

// Note detail / review page. Reads via direct Supabase (RLS-scoped).
// Selects mirror docs/api-contracts.md → "Note detail".
export default async function NoteDetailPage({ params }: { params: Params }) {
  const { id } = await params;

  const supabase = await createSupabaseServerClient();

  const [{ data: note, error: noteErr }, { data: destinations }] = await Promise.all([
    supabase
      .from('notes')
      .select(
        `
        id,
        title,
        summary,
        content_markdown,
        note_type,
        tasks,
        action_candidates,
        status,
        processing_error,
        model,
        processed_at,
        created_at,
        updated_at,
        sessions ( id, source, transcript, language, duration_seconds, created_at ),
        exports ( id, status, demo_mode, external_url, external_id, provider, error, updated_at )
      `,
      )
      .eq('id', id)
      .maybeSingle(),
    supabase
      .from('destinations')
      .select('id, name, destination_type, is_default, default_export_mode')
      .order('is_default', { ascending: false })
      .order('name', { ascending: true }),
  ]);

  if (noteErr) {
    return (
      <main className="mx-auto w-full max-w-3xl px-6 py-12">
        <div
          role="alert"
          className="rounded-lg border border-error bg-error/10 px-4 py-3 text-sm text-text-primary"
        >
          Failed to load note: {noteErr.message}
        </div>
      </main>
    );
  }

  if (!note) notFound();

  const session = Array.isArray(note.sessions) ? note.sessions[0] : note.sessions;
  const exportRow = Array.isArray(note.exports) ? note.exports[0] : note.exports;

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-8 px-6 py-12 animate-fade-in">
      <header className="flex flex-col gap-2">
        <Link
          href="/app/notes"
          className="text-sm text-text-secondary hover:text-text-primary transition-colors inline-flex items-center gap-1 w-fit"
        >
          ← All notes
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-4 mt-2">
          <h1 className="text-3xl font-semibold tracking-tight text-text-primary">
            {note.title || 'Untitled note'}
          </h1>
          <span className="rounded-full bg-bg-subtle px-3 py-1 text-xs font-semibold text-text-secondary border border-border-default uppercase tracking-wider font-mono">
            {note.status}
            {note.model ? ` · ${note.model}` : ''}
          </span>
        </div>
        {note.summary && (
          <p className="text-base text-text-secondary mt-1">{note.summary}</p>
        )}
        {note.processing_error && (
          <p
            role="alert"
            className="rounded-md border border-error bg-error/10 px-3 py-2 text-xs text-text-primary mt-2 animate-pulse"
          >
            Last processing error: {note.processing_error}
          </p>
        )}
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Pane: Transcript and Content Markdown (7 cols) */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          <section aria-labelledby="clean-heading" className="flex flex-col gap-2">
            <div className="flex items-center justify-between min-h-[36px]">
              <h2
                id="clean-heading"
                className="text-xs font-semibold uppercase tracking-wider text-text-muted font-mono animate-fade-in"
              >
                Clean Note
              </h2>
              {note.content_markdown && (
                <NoteMarkdownActions title={note.title || 'Untitled note'} markdown={note.content_markdown} />
              )}
            </div>
            <div className="rounded-xl border border-border-default bg-bg-elevated p-6 text-sm leading-relaxed text-text-secondary min-h-[300px]">
              {note.content_markdown ? (
                <pre className="whitespace-pre-wrap font-sans text-sm text-text-primary">{note.content_markdown}</pre>
              ) : (
                <div className="flex flex-col items-center justify-center text-center py-12">
                  <svg className="h-10 w-10 text-text-muted/30 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <p className="text-sm text-text-muted">
                    Clean note will appear after you click <strong className="text-text-primary">Process note</strong> on the right.
                  </p>
                </div>
              )}
            </div>
          </section>

          <section aria-labelledby="transcript-heading" className="flex flex-col gap-2">
            <details className="group rounded-xl border border-border-default bg-bg-elevated/60 p-5 transition-all duration-300">
              <summary className="flex justify-between items-center text-xs font-semibold uppercase tracking-wider text-text-muted font-mono select-none cursor-pointer">
                <span id="transcript-heading">Raw Transcript</span>
                <span className="text-[10px] text-text-muted font-normal group-open:hidden">[click to show]</span>
                <span className="text-[10px] text-text-muted font-normal hidden group-open:inline">[click to hide]</span>
              </summary>
              <div className="mt-4 whitespace-pre-wrap text-xs leading-relaxed text-text-secondary border-t border-border-default/40 pt-4 font-mono">
                {session?.transcript ?? <em className="text-text-muted">No transcript yet.</em>}
              </div>
            </details>
          </section>
        </div>

        {/* Right Pane: Actions, Interactive Tasks Checklist, Export Status (5 cols) */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <section className="flex flex-col gap-2 rounded-xl border border-border-default bg-bg-elevated p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted font-mono mb-2">Actions</h2>
            <NoteActions
              noteId={note.id}
              status={note.status as 'draft' | 'processing' | 'processed' | 'error'}
              hasExport={Boolean(exportRow)}
              destinations={(destinations ?? []) as Array<{
                id: string;
                name: string;
                destination_type: 'page' | 'database';
                is_default: boolean;
                default_export_mode: 'create_new' | 'append';
              }>}
            />
          </section>

          <section aria-labelledby="tasks-heading" className="flex flex-col gap-2 rounded-xl border border-border-default bg-bg-elevated p-5">
            <InteractiveTasks noteId={note.id} initialTasks={(note.tasks as any) || []} />
          </section>

          <section aria-labelledby="export-heading" className="flex flex-col gap-2 rounded-xl border border-border-default bg-bg-elevated p-5">
            <h2
              id="export-heading"
              className="text-xs font-semibold uppercase tracking-wider text-text-muted font-mono"
            >
              Export Status
            </h2>
            <div className="mt-1 border-t border-border-default/40 pt-3">
              {exportRow ? (
                <div className="flex flex-col gap-3 text-sm text-text-secondary">
                  <div className="flex items-center justify-between">
                    <span>Status:</span>
                    <span className="font-semibold text-text-primary uppercase text-xs font-mono rounded bg-bg-subtle border border-border-default px-1.5 py-0.5">
                      {exportRow.status}
                      {exportRow.demo_mode ? ' (demo)' : ''}
                    </span>
                  </div>
                  {exportRow.external_url && (
                    <p>
                      <a
                        href={exportRow.external_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 underline text-accent hover:text-accent/80 transition-colors"
                      >
                        Open in {exportRow.provider}
                        <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                        </svg>
                      </a>
                    </p>
                  )}
                  {exportRow.error && (
                    <p className="text-error font-medium">Error: {exportRow.error}</p>
                  )}
                  {exportRow.demo_mode && (
                    <p className="text-xs text-text-muted leading-relaxed">
                      Demo preview only — no real Notion page was created. The payload is stored on the
                      export row for inspection.
                    </p>
                  )}
                </div>
              ) : (
                <em className="text-xs text-text-muted leading-relaxed block">
                  Not yet exported. Use the Export button above once the note is processed.
                </em>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
