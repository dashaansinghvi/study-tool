import 'server-only';
import { ServiceError } from './errors';
import { NoteOutputSchema, type NoteOutput, type ProcessOptions } from './claude';

// Google Gemini provider via the Generative Language REST API.
//
// We talk to v1beta directly with fetch() so we don't take a runtime
// dependency on @google/genai. Strict JSON is enforced via
// generationConfig.responseMimeType + responseSchema, then re-validated
// with zod before it leaves this module.
//
// GEMINI_API_KEY and GEMINI_MODEL never leave the server. The API key
// rides as ?key=... on the request URL — that URL is never logged.

export const GEMINI_MODEL_DEFAULT = 'gemini-2.5-flash';
const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
const GEMINI_TIMEOUT_MS = 30_000;

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

// Gemini's JSON-schema dialect uses UPPERCASE primitive type names. We mirror
// the shape produced by lib/claude.ts so both providers return the same shape.
function buildGeminiSchema(extractTasks: boolean) {
  const taskItems = {
    type: 'OBJECT',
    properties: {
      id: { type: 'STRING' },
      text: { type: 'STRING' },
      done: { type: 'BOOLEAN' },
      due_date: { type: 'STRING', nullable: true },
      priority: {
        type: 'STRING',
        enum: ['low', 'medium', 'high'],
        nullable: true,
      },
    },
    required: ['id', 'text', 'done'],
  };

  return {
    type: 'OBJECT',
    properties: {
      title: { type: 'STRING' },
      summary: { type: 'STRING' },
      content_markdown: { type: 'STRING' },
      note_type: {
        type: 'STRING',
        enum: ['idea', 'task', 'journal', 'meeting', 'other'],
      },
      tasks: extractTasks
        ? { type: 'ARRAY', items: taskItems }
        : { type: 'ARRAY', items: taskItems, maxItems: 0 },
      action_candidates: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            type: {
              type: 'STRING',
              enum: ['task', 'event', 'reminder', 'email_draft'],
            },
            label: { type: 'STRING' },
            payload: { type: 'OBJECT' },
          },
          required: ['type', 'label', 'payload'],
        },
        ...(extractTasks ? {} : { maxItems: 0 }),
      },
    },
    required: ['title', 'summary', 'content_markdown', 'note_type', 'tasks', 'action_candidates'],
  };
}

type GeminiResponse = {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
    finishReason?: string;
  }>;
  promptFeedback?: { blockReason?: string };
  error?: { message?: string; status?: string };
};

export async function processTranscriptWithGemini(
  transcript: string,
  opts: ProcessOptions = {},
): Promise<NoteOutput> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new ServiceError('not_configured', 'GEMINI_API_KEY is not set.');
  }

  const model = process.env.GEMINI_MODEL ?? GEMINI_MODEL_DEFAULT;
  const extractTasks = opts.extractTasks !== false;
  const formattedDate = opts.formattedDate;

  const taskInstruction = extractTasks
    ? 'If the speaker mentioned any tasks, surface them in tasks[] with stable ids ("task-1", "task-2", …). If they did not mention any actual tasks, return tasks: [] and do not invent tasks. Populate action_candidates only when an action is genuinely implied. DO NOT include a "Tasks", "Extracted tasks", "Action items", "Todo", or "Follow-ups" section inside content_markdown — tasks live only in the tasks array and the UI renders them separately.'
    : 'DO NOT extract tasks. Return tasks: [] and action_candidates: []. DO NOT include any "Tasks", "Extracted tasks", "Action items", "Todo", or "Follow-ups" section in content_markdown.';

  const dateInstruction = formattedDate
    ? `The note must include today's date. The value add_date=true means the note must include the actual formatted date below — not the literal string "yes". Always include this exact date near the top of content_markdown, on its own line, before any other content: Date: ${formattedDate}`
    : '';

  const prompt =
    `You are converting a raw voice transcript into a clean structured note for the speaker.\n` +
    `Faithfully extract what they said. Do not invent facts.\n` +
    `${taskInstruction}\n` +
    (dateInstruction ? `${dateInstruction}\n` : '') +
    `Return ONLY the JSON object described by the schema — no commentary, no markdown fences.\n\n` +
    `Transcript:\n"""\n${transcript}\n"""`;

  const body = {
    contents: [
      {
        role: 'user',
        parts: [{ text: prompt }],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 4096,
      responseMimeType: 'application/json',
      responseSchema: buildGeminiSchema(extractTasks),
    },
  };

  const url = `${GEMINI_BASE_URL}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), GEMINI_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
  } catch (err) {
    const aborted = (err as Error)?.name === 'AbortError';
    throw new ServiceError(
      'upstream_failed',
      aborted
        ? 'Gemini request timed out.'
        : `Gemini request failed: ${err instanceof Error ? err.message : 'unknown'}`,
      undefined,
      true,
    );
  } finally {
    clearTimeout(t);
  }

  let json: GeminiResponse;
  try {
    json = (await res.json()) as GeminiResponse;
  } catch {
    throw new ServiceError(
      'upstream_failed',
      `Gemini returned non-JSON (HTTP ${res.status}).`,
      undefined,
      true,
    );
  }

  if (!res.ok) {
    const msg = json?.error?.message ?? `HTTP ${res.status}`;
    throw new ServiceError('upstream_failed', `Gemini error: ${msg}`, undefined, true);
  }
  if (json.promptFeedback?.blockReason) {
    throw new ServiceError(
      'upstream_failed',
      `Gemini blocked the request: ${json.promptFeedback.blockReason}`,
      undefined,
      false,
    );
  }

  const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text || typeof text !== 'string') {
    throw new ServiceError(
      'upstream_failed',
      'Gemini returned no text part.',
      undefined,
      true,
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(text);
  } catch {
    throw new ServiceError(
      'upstream_failed',
      'Gemini returned non-JSON content despite responseMimeType=application/json.',
      undefined,
      true,
    );
  }

  const parsed = NoteOutputSchema.safeParse({
    ...(typeof parsedJson === 'object' && parsedJson !== null ? parsedJson : {}),
    model,
  });
  if (!parsed.success) {
    throw new ServiceError(
      'upstream_failed',
      'Gemini returned malformed structured output.',
      parsed.error.flatten(),
      true,
    );
  }
  return parsed.data;
}
