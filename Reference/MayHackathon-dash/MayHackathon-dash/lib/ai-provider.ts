import 'server-only';
import { ServiceError } from './errors';
import {
  processTranscriptWithClaude,
  buildDemoOutput,
  type NoteOutput,
} from './claude';
import { processTranscriptWithGemini } from './gemini';
import { getFormattedTodayDate } from './date-format';

// Single entry point for note processing. Picks a provider based on
// AI_PROVIDER (with sensible fallback to whichever key is set), runs it,
// then applies two hard guards before the result leaves the module:
//   1. `extractTasks=false` is enforced post-hoc so a chatty model can't
//      sneak tasks back in.
//   2. The actual formatted "today" date is guaranteed to appear near the
//      top of content_markdown, and any stray task-section headings are
//      stripped (tasks render from the tasks array, not from prose).

export type Provider = 'anthropic' | 'gemini' | 'demo';

export type ProcessOptions = {
  extractTasks?: boolean;
  /**
   * Override the date that gets injected into content_markdown. Defaults
   * to `getFormattedTodayDate()` (today in `APP_TIMEZONE`).
   */
  formattedDate?: string;
};

/**
 * Resolve the configured provider given current env.
 * - Explicit `AI_PROVIDER` always wins.
 * - Otherwise prefer Anthropic if `ANTHROPIC_API_KEY` is set (preserve the
 *   pre-existing default).
 * - Otherwise prefer Gemini if `GEMINI_API_KEY` is set.
 * - Otherwise fall back to demo if `ENABLE_DEMO_FALLBACK=true`.
 * - Otherwise return `null` (no usable provider).
 */
export function resolveProvider(): Provider | null {
  const raw = (process.env.AI_PROVIDER ?? '').trim().toLowerCase();
  if (raw === 'anthropic' || raw === 'gemini' || raw === 'demo') return raw;

  if (process.env.ANTHROPIC_API_KEY) return 'anthropic';
  if (process.env.GEMINI_API_KEY) return 'gemini';
  if (process.env.ENABLE_DEMO_FALLBACK === 'true') return 'demo';
  return null;
}

/** Human-readable label for the picked provider — shown in UI/status pills. */
export function providerLabel(p: Provider | null): string {
  switch (p) {
    case 'anthropic':
      return 'Claude';
    case 'gemini':
      return 'Gemini';
    case 'demo':
      return 'Demo fallback';
    default:
      return 'Not configured';
  }
}

/**
 * What the *current process is actually going to do* given env.
 * Useful for the UI ("AI processing: Gemini") and for surfacing edge cases
 * like "AI_PROVIDER=gemini but GEMINI_API_KEY missing → demo fallback".
 */
export function describeActiveProcessing(): {
  resolved: Provider | null;
  effective: Provider | null;
  reason: string;
} {
  const resolved = resolveProvider();
  const demoOn = process.env.ENABLE_DEMO_FALLBACK === 'true';

  if (resolved === 'anthropic') {
    if (process.env.ANTHROPIC_API_KEY) {
      return { resolved, effective: 'anthropic', reason: 'AI_PROVIDER=anthropic' };
    }
    if (demoOn) {
      return {
        resolved,
        effective: 'demo',
        reason: 'AI_PROVIDER=anthropic but ANTHROPIC_API_KEY missing — using demo fallback.',
      };
    }
    return {
      resolved,
      effective: null,
      reason: 'AI_PROVIDER=anthropic but ANTHROPIC_API_KEY missing.',
    };
  }

  if (resolved === 'gemini') {
    if (process.env.GEMINI_API_KEY) {
      return { resolved, effective: 'gemini', reason: 'AI_PROVIDER=gemini' };
    }
    if (demoOn) {
      return {
        resolved,
        effective: 'demo',
        reason: 'AI_PROVIDER=gemini but GEMINI_API_KEY missing — using demo fallback.',
      };
    }
    return {
      resolved,
      effective: null,
      reason: 'AI_PROVIDER=gemini but GEMINI_API_KEY missing.',
    };
  }

  if (resolved === 'demo') {
    return { resolved, effective: 'demo', reason: 'AI_PROVIDER=demo' };
  }

  return {
    resolved: null,
    effective: null,
    reason: 'No AI provider configured. Set AI_PROVIDER + the matching API key.',
  };
}

/** Post-process: enforce extractTasks=false so we never write extracted tasks. */
function enforceExtractTasks(out: NoteOutput, extractTasks: boolean): NoteOutput {
  if (extractTasks) return out;
  if (
    (Array.isArray(out.tasks) && out.tasks.length === 0) &&
    (Array.isArray(out.action_candidates) && out.action_candidates.length === 0)
  ) {
    return out;
  }
  return { ...out, tasks: [], action_candidates: [] };
}

// Headings we treat as "task sections" and strip from content_markdown.
// Tasks are stored in the structured `tasks` array and rendered separately
// by the UI + Notion export, so any prose-side task section is duplication
// at best and the source of the malformed "## Extracted tasks- [ ]…"
// fragment at worst.
const TASK_HEADING_NAMES = [
  'tasks',
  'extracted tasks',
  'extracted tasks (heuristic)',
  'action items',
  'todo',
  'todos',
  'to-do',
  'to-dos',
  'follow-up',
  'follow ups',
  'follow-ups',
  'followups',
];

function isTaskHeading(line: string): { level: number } | null {
  const m = /^(#{1,3})\s+(.+?)\s*$/.exec(line);
  if (!m) return null;
  if (TASK_HEADING_NAMES.includes(m[2].toLowerCase())) {
    return { level: m[1].length };
  }
  return null;
}

/**
 * Models sometimes glue todo items onto the heading line, producing
 *   "## Extracted tasks- [ ] foo- [ ] bar"
 * Insert a newline before any `- [ ]` / `- [x]` that's not already at
 * the start of its line, so the heading-section stripper can recognise
 * (and remove) the bullets that follow.
 */
function normalizeTaskFragments(md: string): string {
  return md.replace(/(\S)\s?(-\s*\[[ xX]\]\s)/g, '$1\n$2');
}

/**
 * Remove any section in `md` whose heading is one of `TASK_HEADING_NAMES`.
 * A section runs from its heading to the next heading of equal-or-higher
 * level, or to end-of-file. Other headings and prose are preserved.
 */
function stripTaskSections(md: string): string {
  const normalized = normalizeTaskFragments(md);
  const lines = normalized.split('\n');
  const out: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const heading = isTaskHeading(lines[i]);
    if (heading) {
      // Skip the heading line itself plus any following lines until we hit
      // a heading at equal-or-higher precedence (lower `#` count) or EOF.
      i += 1;
      while (i < lines.length) {
        const nextHeading = /^(#{1,3})\s+/.exec(lines[i]);
        if (nextHeading && nextHeading[1].length <= heading.level) break;
        i += 1;
      }
      continue;
    }
    out.push(lines[i]);
    i += 1;
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Make sure the literal `formattedDate` string appears inside the note.
 * The check is intentionally narrow: we look for the verbatim formatted
 * value (e.g. "May 24, 2026"), not the word "date" — that way the model
 * cannot pass the guard by writing "Add today's date: yes".
 */
function ensureDate(md: string, formattedDate: string): string {
  if (!formattedDate) return md;
  if (md.includes(formattedDate)) return md;
  const trimmed = md.trimStart();
  const sep = trimmed.length > 0 ? '\n\n' : '';
  return `Date: ${formattedDate}${sep}${trimmed}`;
}

function applyContentGuards(
  out: NoteOutput,
  opts: { formattedDate: string },
): NoteOutput {
  const stripped = stripTaskSections(out.content_markdown ?? '');
  const dated = ensureDate(stripped, opts.formattedDate);
  if (dated === out.content_markdown) return out;
  return { ...out, content_markdown: dated };
}

export async function processWithProvider(
  transcript: string,
  opts: ProcessOptions = {},
): Promise<NoteOutput> {
  const extractTasks = opts.extractTasks !== false; // default true
  const formattedDate = opts.formattedDate ?? getFormattedTodayDate();
  const { effective, reason } = describeActiveProcessing();

  if (!effective) {
    throw new ServiceError('not_configured', reason);
  }

  let out: NoteOutput;
  switch (effective) {
    case 'anthropic':
      out = await processTranscriptWithClaude(transcript, {
        extractTasks,
        formattedDate,
      });
      break;
    case 'gemini':
      out = await processTranscriptWithGemini(transcript, {
        extractTasks,
        formattedDate,
      });
      break;
    case 'demo':
      out = buildDemoOutput(transcript, { extractTasks, formattedDate });
      break;
  }

  out = enforceExtractTasks(out, extractTasks);
  out = applyContentGuards(out, { formattedDate });
  return out;
}
