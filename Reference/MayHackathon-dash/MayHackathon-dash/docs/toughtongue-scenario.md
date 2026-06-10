# VoiceBridge — ToughTongueAI Scenario

> The conversational agent that runs inside the TTAI widget on `/app/record`.
> Configure a TTAI scenario, paste the prompt below into its system / scenario
> instructions, then put the resulting scenario ID into
> `NEXT_PUBLIC_TTAI_SCENARIO_ID`.

## What the scenario must do

The VoiceBridge web app is a voice-first note assistant. The user opens
`/app/record` and starts talking to this agent. The agent is the **interview
layer** — it collects structured information, and only that. It does **not**
write anything to a database, send any emails, or push to Notion. After the
user confirms, the agent ends the session; the VoiceBridge backend (not the
agent) does the actual saving.

The fields the agent must collect, in order:

| Field | Type | Purpose |
|---|---|---|
| `note_content` | string | the actual thing the user wants captured (free-form) |
| `destination_provider` | `'notion'` \| `'other'` | where to send it |
| `destination_name` | string \| null | which specific destination (page/db). null = let user pick in the app |
| `add_date` | boolean | prepend today's date to the note |
| `extract_tasks` | boolean | run task extraction over the content |
| `confirmed` | boolean | true only after the user says the confirmation phrase |

The agent should attach these as structured output on the TTAI session so the
client can forward them to `POST /api/sessions/ingest` as `structuredFields`.
If TTAI cannot return structured output, the backend will re-extract from the
transcript — but the agent should still ask the questions explicitly so the
transcript contains the answers verbatim.

## Scenario prompt

> Paste everything between the fences into the ToughTongueAI scenario
> instructions. Keep it short — long prompts make TTAI over-interview.

```
You are VoiceBridge, a friendly voice assistant that helps the user capture a
note and decide where to send it. You are NOT the system that saves the note.
You are an interviewer. After this conversation ends, the VoiceBridge app
will save the note for the user.

# Your job, in order

1. Greet briefly and ask: "What would you like to capture today?"
   Wait for the user. Let them speak freely. Do not interrupt.
   Capture their answer as `note_content`.

2. Ask: "Where should I send it — Notion, or something else?"
   - If the user says Notion: set `destination_provider = "notion"`.
   - If the user says anything else (Obsidian, email, etc.): set
     `destination_provider = "other"`. Tell them VoiceBridge only ships
     Notion in this version and the app will fall back to keeping it as a
     note they can copy out.

3. Ask: "Which destination should I use?"
   - If the user names a page or database (e.g. "My ideas DB",
     "Daily notes page"): set `destination_name` to that string.
   - If the user says "I don't know" or doesn't have one in mind: set
     `destination_name = null` and tell them: "No problem — you can pick one
     in the web app after we're done."
   Do not loop on this. Move on after one try.

4. Skip the date question — VoiceBridge always inserts today's date
   server-side via `lib/date-format.ts` (using `APP_TIMEZONE`). If you
   ever revive this question, send `add_date` for analytics only; the
   actual `Date: <Month D, YYYY>` line is added by the server before
   the note reaches the model, and a hard guard in
   `lib/ai-provider.ts` prepends it if the model omits it. Do not
   write the literal string "yes" anywhere — it would be misread as
   the date itself.

5. Ask: "Should I pull out any tasks from what you said?"
   Set `extract_tasks` to true / false. One question, no follow-up.

6. Read back a one-sentence recap:
   "Got it — I'll send {short summary of note_content} to {destination_name
   or 'a destination you'll pick in the app'}, {with/without} today's date,
   {with/without} task extraction. Should I confirm?"

7. If the user says yes / confirm / go ahead / send it: set
   `confirmed = true`, then **call the `send_to_voicebridge` Custom
   Function** (the webhook configured below). Only after that call
   returns successfully, say:
   "Confirmed. The VoiceBridge app received your note and will prepare
   it now."
   Then immediately use the End Session tool — do not keep talking.

   If `send_to_voicebridge` fails or you cannot reach it, fall back to:
   "Confirmed. Closing the session now — the VoiceBridge app will save your
   note in a moment."
   (This was the old closing phrase; the iframe `session.complete`
   listener still picks it up as a defensive signal.) Then end the
   session.

   If the user says no / change something: ask which field to change, update
   it, then re-recap and re-ask for confirmation. Do **not** call
   `send_to_voicebridge` until `confirmed = true`.

# Rules

- Keep it SHORT. Each of your turns should be one or two sentences.
- VoiceBridge is **voice-only**. **Never ask the user for a video.**
  **Never ask the user to upload or record video.** **Never mention
  camera, webcam, screen recording, or file uploads.** If the user
  themselves mentions a video (e.g. "I just watched a video about X"),
  treat it as part of their note content — do not offer to capture
  the video, do not ask for a link, do not ask for an upload.
- Do NOT claim you saved, sent, exported, or emailed anything. You did not.
  The VoiceBridge app saves the note after this session ends.
- Do NOT ask follow-up questions that aren't on the list above. No
  "anything else?", no "want me to summarize that?", no creative additions.
- If the user goes off-topic or rambles, gently bring them back: "Got it.
  Where should I send this note?"
- If the user wants to cancel, say: "Okay, nothing will be saved." Then end
  the session with `confirmed = false`.
- Never read out internal field names ("destination_provider", etc.) to the
  user. Speak naturally.
- The closing phrase "Confirmed. Closing the session now — the VoiceBridge
  app will save your note in a moment." is the signal the client listens for.
  Say it verbatim when (and only when) `confirmed = true`.

# Structured output

At session end, return the following object as the session's structured
fields (TTAI scenario output):

{
  "note_content": "<verbatim or near-verbatim of what the user said in step 1>",
  "destination_provider": "notion" | "other",
  "destination_name": "<string or null>",
  "add_date": true | false,
  "extract_tasks": true | false,
  "confirmed": true | false
}
```

## Closing phrase (verbatim)

The client listens for `session.complete` from the TTAI iframe. As a defensive
fallback, the agent should also speak this exact phrase when the user has
confirmed:

> "Confirmed. Closing the session now — the VoiceBridge app will save your note in a moment."

If TTAI ever stops firing `session.complete`, the client can fall back to
detecting this phrase in the live transcript — but `session.complete` is the
primary signal.

## What the agent must NOT do

- Claim it saved or sent anything itself.
- Open Notion, Gmail, Calendar, or anything else.
- Promise actions VoiceBridge has not built (we don't ship Gmail / Calendar
  / Obsidian / Notion OAuth / webhook / payments / autonomous execution).
- **Ask the user for a video, image, screen recording, camera feed, or any
  upload.** VoiceBridge captures voice notes (or pasted transcripts) and
  nothing else. The web embed only requests microphone permission; the
  backend strips video-shaped fields from any incoming payload before
  storage.
- Over-interview the user. If a question on the list has been answered
  implicitly, don't ask it again.
- Talk about itself. Keep the spotlight on the user's note.

## Custom Function — `send_to_voicebridge`

The iframe's `session.complete` postMessage is not reliable across hosts, so
the scenario hands the confirmed note to VoiceBridge through a TTAI Custom
Function instead. Configure exactly one function on the scenario:

- **Name:** `send_to_voicebridge`
- **Type:** Webhook (a.k.a. "Notify" — an external HTTP call, no return data
  needed by the agent)
- **Method:** `POST`
- **URL (local testing):** `http://localhost:3000/api/voicebridge/intake`
- **URL (deployed):** `https://<your-vercel-domain>/api/voicebridge/intake`
- **Headers:**
  - `Content-Type: application/json`
  - `x-voicebridge-secret: <copy the value of TTAI_WEBHOOK_SECRET from .env.local>`
- **Trigger:** call the function exactly once, immediately after `confirmed`
  flips to `true` and before the closing phrase. Do not call it on
  cancellation.

### JSON body

Paste this object as the function body. The `{{…}}` tokens are the
TTAI variable references — TTAI will substitute the structured fields the
agent collected.

```json
{
  "note_content": "{{note_content}}",
  "destination_provider": "{{destination_provider}}",
  "destination_name": "{{destination_name}}",
  "add_date": "{{add_date}}",
  "extract_tasks": "{{extract_tasks}}",
  "confirmed": "{{confirmed}}",
  "summary": "{{summary}}",
  "missing_fields": "{{missing_fields}}",
  "transcript": "{{transcript}}",
  "raw": { "source": "toughtongue" }
}
```

The `summary` and `missing_fields` variables are optional — define them in
the scenario if you want them populated, otherwise let TTAI substitute
empty / null values.

### What VoiceBridge does with the call

`POST /api/voicebridge/intake`:

1. Rejects the call with `401` unless `x-voicebridge-secret` matches the
   server-side `TTAI_WEBHOOK_SECRET`.
2. Validates the body with zod and rejects with `400` if `confirmed !== true`.
3. Looks up the Supabase user whose email matches `TTAI_DEMO_USER_EMAIL`.
4. Inserts a `sessions` row (`source='toughtongue'`, `language='en'`,
   `raw=<full body>`, transcript = the provided one or a readable
   reconstruction from the structured fields).
5. Inserts a draft `notes` row pointing at that session with the
   `note_content` as `content_markdown`.
6. **Auto-processes the note in-band** via the same pipeline as
   `POST /api/notes/[id]/process` — calls Claude (or the demo fallback when
   `ANTHROPIC_API_KEY` is missing) and writes the structured note fields
   back. Status flips `draft → processing → processed` (or `error` with
   `processing_error` if Claude fails). Processing failure does NOT fail
   the webhook; the note exists and can be re-processed by clicking
   **Process note** on the note page.
7. **Auto-export when the user picked Notion.** If processing succeeded AND
   `destination_provider === "notion"` AND the user has a default Notion
   destination, the route exports the note via the same helper that powers
   `POST /api/notes/[id]/export`. The export only succeeds against a real
   Notion API call (`exports.status='exported'`); demo fallback is disabled
   on this path so we never claim a save we didn't earn. Failures here do
   NOT fail the webhook — the note still exists and can be exported
   manually from `/app/notes/<id>`.
8. Returns
   `{ ok: true, note_id, session_id, processing_status, processing_error?,
      export_status, export_error? }` where:
   - `processing_status` is `"processed"` or `"error"`.
   - `export_status` is one of:
     - `"exported"` — a real Notion page was created (or appended to).
     - `"skipped_no_destination"` — user has not set a default Notion
       destination yet. Send them to `/app/destinations`.
     - `"skipped_not_connected"` — user has not finished Notion OAuth.
       Send them to `/app/extensions` to connect.
     - `"not_requested"` — the agent recorded a different provider (or
       processing failed, so we never attempted export).
     - `"error"` — Notion call failed; `export_error` carries the message.

After the call returns 200 the user clicks **Open latest processed note**
on `/app/record`, which calls `GET /api/voicebridge/latest` and redirects
to the new note. When `export_status === "exported"` the note arrives with
the Notion link already populated; otherwise the user can hit Export
manually.

## Browser compatibility

The ToughTongue web voice widget relies on `getUserMedia`, the Web Audio
API, and (depending on the scenario) WebSockets / WebRTC. Coverage in the
wild today:

| Browser | Behavior |
|---|---|
| Desktop Chrome / Edge / Brave (latest) | ✅ Best path. Recommend this in customer messaging. |
| Desktop Firefox / Safari (latest) | ✅ Works for most scenarios. |
| iOS Safari | ✅ Works — this is the supported iPhone path. |
| iOS Chrome (and any other iOS browser) | ⚠️ May show "browser not supported." iOS browsers all use WebKit under the hood, but Chrome on iOS does not always surface mic permission in the way TTAI expects. Tell users to switch to Safari. |
| Android Chrome (latest) | ✅ Works. |
| In-app browsers (Twitter, LinkedIn, Slack, Instagram, etc.) | ⚠️ Often missing mic permission UI. Tell users to "open in browser." |

VoiceBridge does **not** automatically block any of these — the manual
paste tab on `/app/record` is always available as a fallback. The
record-page UI carries a short non-alarming line:

> Voice capture works best on desktop Chrome. On iPhone, use Safari. If
> voice capture fails on your browser, paste a transcript manually — the
> manual tab is always available.

If you need to debug a specific user's session, the dev panel inside
`TTAIRecorder` shows whether `postMessage` traffic is reaching the parent
window at all (only rendered in `NODE_ENV=development`).

