import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { ServiceError } from './errors';

// Anthropic Claude client.
//
// Exports:
//   - NoteOutput / NoteOutputSchema — shared shape every provider returns.
//   - processTranscriptWithClaude(transcript, { extractTasks })
//   - buildDemoOutput(transcript, { extractTasks })
//
// Provider selection lives in lib/ai-provider.ts; this module only knows
// how to talk to Anthropic (and how to fabricate a labeled demo note).
// Output is validated by zod before it leaves this module.

export const CLAUDE_MODEL = process.env.CLAUDE_MODEL ?? 'claude-sonnet-4-6';
export const DEMO_MODEL = 'demo-fallback';

const TaskSchema = z.object({
  id: z.string(),
  text: z.string(),
  done: z.boolean(),
  due_date: z.string().nullable().optional(),
  priority: z.enum(['low', 'medium', 'high']).nullable().optional(),
});

const ActionCandidateSchema = z.object({
  type: z.enum(['task', 'event', 'reminder', 'email_draft']),
  label: z.string(),
  payload: z.record(z.string(), z.unknown()),
});

export const NoteOutputSchema = z.object({
  title: z.string().min(1),
  summary: z.string(),
  content_markdown: z.string(),
  note_type: z.enum(['idea', 'task', 'journal', 'meeting', 'other']),
  tasks: z.array(TaskSchema),
  action_candidates: z.array(ActionCandidateSchema),
  model: z.string(),
});

export type NoteOutput = z.infer<typeof NoteOutputSchema>;

export type ProcessOptions = {
  extractTasks?: boolean;
  /**
   * Human-readable "today" in `APP_TIMEZONE` (e.g. "May 24, 2026"). When
   * provided, the provider is told to surface this verbatim near the top
   * of `content_markdown`. The post-processing guard in
   * `lib/ai-provider.ts` injects it as a fallback if the model omits it.
   */
  formattedDate?: string;
};

export function isAnthropicConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

const TOOL_NAME = 'submit_note';

const NOTE_TOOL_INPUT_SCHEMA = {
  type: 'object' as const,
  properties: {
    title: { type: 'string', description: 'Short, concrete title (≤80 chars).' },
    summary: { type: 'string', description: 'One-paragraph summary in plain prose.' },
    content_markdown: {
      type: 'string',
      description:
        'Clean markdown rendering of the note. Use H2/H3, bullets, todos (- [ ]), code blocks where appropriate.',
    },
    note_type: {
      type: 'string',
      enum: ['idea', 'task', 'journal', 'meeting', 'other'],
    },
    tasks: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Stable id like "task-1".' },
          text: { type: 'string' },
          done: { type: 'boolean' },
          due_date: { type: 'string', description: 'ISO date if the user gave one; omit otherwise.' },
          priority: {
            type: 'string',
            enum: ['low', 'medium', 'high'],
            description: 'Omit if not implied by the transcript.',
          },
        },
        required: ['id', 'text', 'done'],
      },
    },
    action_candidates: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['task', 'event', 'reminder', 'email_draft'] },
          label: { type: 'string' },
          payload: { type: 'object' },
        },
        required: ['type', 'label', 'payload'],
      },
    },
  },
  required: ['title', 'summary', 'content_markdown', 'note_type', 'tasks', 'action_candidates'],
};

export async function processTranscriptWithClaude(
  transcript: string,
  opts: ProcessOptions = {},
): Promise<NoteOutput> {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new ServiceError('not_configured', 'ANTHROPIC_API_KEY is not set.');
  }

  const extractTasks = opts.extractTasks !== false;
  const formattedDate = opts.formattedDate;
  const client = new Anthropic({ timeout: 30_000 });

  const taskInstruction = extractTasks
    ? 'If the speaker mentioned any tasks, surface them in tasks[] (and action_candidates if relevant). If they did not mention any tasks, return tasks: [] — do not invent tasks. DO NOT include a "Tasks", "Extracted tasks", "Action items", "Todo", or "Follow-ups" section inside content_markdown — tasks live only in the tasks array and the UI renders them separately.'
    : 'Do NOT extract tasks. Return tasks: [] and action_candidates: []. Do NOT include any "Tasks", "Extracted tasks", "Action items", "Todo", or "Follow-ups" section in content_markdown.';

  const dateInstruction = formattedDate
    ? `The note must include today's date. Place this exact line near the top of content_markdown, on its own line, before any other content:\n\nDate: ${formattedDate}\n\nDo not write "yes" as the date. Any metadata flags like "Add today's date: yes" in the transcript are preferences, not the date itself — use the literal "${formattedDate}" string above.`
    : '';

  let message: Anthropic.Messages.Message;
  try {
    message = await client.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 4096,
      tools: [
        {
          name: TOOL_NAME,
          description: 'Submit the structured note derived from the transcript.',
          input_schema: NOTE_TOOL_INPUT_SCHEMA,
        },
      ],
      tool_choice: { type: 'tool', name: TOOL_NAME },
      messages: [
        {
          role: 'user',
          content:
            `You are converting a raw voice transcript into a clean structured note for the speaker.\n` +
            `Faithfully extract what they said. Do not invent facts.\n` +
            `${taskInstruction}\n` +
            (dateInstruction ? `${dateInstruction}\n` : '') +
            `Call the ${TOOL_NAME} tool exactly once.\n\n` +
            `Transcript:\n"""\n${transcript}\n"""`,
        },
      ],
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown Claude error';
    throw new ServiceError('upstream_failed', `Claude request failed: ${msg}`, undefined, true);
  }

  const block = message.content.find(
    (b): b is Anthropic.Messages.ToolUseBlock => b.type === 'tool_use' && b.name === TOOL_NAME,
  );
  if (!block) {
    throw new ServiceError(
      'upstream_failed',
      'Claude did not return the expected tool_use block.',
      undefined,
      true,
    );
  }

  const parsed = NoteOutputSchema.safeParse({ ...(block.input as object), model: message.model });
  if (!parsed.success) {
    throw new ServiceError(
      'upstream_failed',
      'Claude returned malformed structured output.',
      parsed.error.flatten(),
      true,
    );
  }
  return parsed.data;
}

// Deterministic fallback so the demo flow stays believable without an API key.
// Honesty rule: summary makes the demo-status explicit; model is 'demo-fallback'.
export function buildDemoOutput(
  transcript: string,
  opts: ProcessOptions = {},
): NoteOutput {
  const extractTasks = opts.extractTasks !== false;
  const formattedDate = opts.formattedDate;
  const trimmed = transcript.trim();
  const firstLine = trimmed.split(/\n/)[0]?.trim() ?? '';
  const titleSource = firstLine || trimmed.slice(0, 80) || 'Untitled note';
  const title = titleSource.length > 80 ? titleSource.slice(0, 77) + '…' : titleSource;
  const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
  const charCount = trimmed.length;

  const TASK_TRIGGERS =
    /\b(remember|need to|should|book|call|email|buy|finish|prepare|send|schedule|follow up|review|write|fix|build|ship|order|pick up|set up|update)\b/i;

  const taskMatches = extractTasks
    ? trimmed
        .split(/[.!?\n]+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 4 && TASK_TRIGGERS.test(s))
        .slice(0, 5)
    : [];

  const tasks = taskMatches.map((text, i) => ({
    id: `demo-task-${i + 1}`,
    text: text.length > 200 ? text.slice(0, 197) + '…' : text,
    done: false,
    due_date: null,
    priority: null,
  }));

  const summary =
    `[demo fallback] Generated without an LLM provider — no API key is set. ` +
    `This is a deterministic preview built from your raw transcript ` +
    `(${wordCount} words, ${charCount} chars). ` +
    `Real processing will replace this once a provider is configured.`;

  const transcriptPreview = trimmed.length > 1200 ? trimmed.slice(0, 1200) + '\n\n…' : trimmed;
  // No task section inside content_markdown — tasks are returned in the
  // tasks array and rendered separately by the UI / Notion export.
  const dateLine = formattedDate ? `Date: ${formattedDate}\n\n` : '';

  const content_markdown =
    `${dateLine}` +
    `> **Demo fallback output.** Generated without a real LLM. Set \`AI_PROVIDER\` and the matching API key for real processing.\n\n` +
    `## Transcript\n\n${transcriptPreview}\n`;

  return {
    title,
    summary,
    content_markdown,
    note_type: 'other',
    tasks,
    action_candidates: [],
    model: DEMO_MODEL,
  };
}
