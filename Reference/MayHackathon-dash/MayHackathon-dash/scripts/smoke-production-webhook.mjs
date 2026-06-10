#!/usr/bin/env node
// VoiceBridge — production webhook smoke test.
//
// Drives POST /api/voicebridge/intake the same way the ToughTongueAI
// Custom Function does, and prints the response so you can confirm the
// note was created AND auto-processed.
//
// USAGE:
//   export VOICEBRIDGE_BASE_URL='https://<your-vercel-domain>'   # defaults to http://localhost:3000
//   export TTAI_WEBHOOK_SECRET='<same value as on the server>'
//   node scripts/smoke-production-webhook.mjs
//
// EXPECTED OUTPUT (happy path with a default Notion destination):
//   ✅ POST /api/voicebridge/intake — status=200
//      note_id:            <uuid>
//      session_id:         <uuid>
//      processing_status:  processed
//      export_status:      exported
//
// export_status reflects what the auto-export did:
//   - "exported"               → wrote a real Notion page (manual click not needed)
//   - "skipped_no_destination" → user has no default Notion destination yet
//   - "skipped_not_connected"  → user has not finished Notion OAuth
//   - "not_requested"          → destination_provider was not "notion"
//   - "error"                  → Notion API failed; export_error explains why
//
// In every case the note exists and can still be exported manually from
// /app/notes/<id>. If processing_status is "error", processing_error is
// printed too — re-process from the note page.

const BASE = process.env.VOICEBRIDGE_BASE_URL ?? 'http://localhost:3000';
const SECRET = process.env.TTAI_WEBHOOK_SECRET;

if (!SECRET) {
  console.error(
    '❌ TTAI_WEBHOOK_SECRET env var not set. Copy it from the server config.',
  );
  process.exit(1);
}

const PAYLOAD = {
  note_content:
    'Smoke test from scripts/smoke-production-webhook.mjs — confirms the webhook creates AND auto-processes a note. ' +
    'I need to ship the demo, push a hotfix, and review the deck so the Tasks section has something real to render.',
  destination_provider: 'notion',
  destination_name: 'Smoke test',
  add_date: true,
  extract_tasks: true,
  confirmed: true,
  summary: 'Production webhook smoke test',
  missing_fields: [],
  transcript: null,
  raw: { source: 'smoke-production-webhook' },
};

const TZ = process.env.APP_TIMEZONE || 'America/Costa_Rica';
const TODAY = new Intl.DateTimeFormat('en-US', {
  timeZone: TZ,
  month: 'long',
  day: 'numeric',
  year: 'numeric',
}).format(new Date());

const main = async () => {
  console.log(`\nVoiceBridge production webhook smoke test → ${BASE}\n`);

  let res;
  try {
    res = await fetch(`${BASE}/api/voicebridge/intake`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-voicebridge-secret': SECRET,
      },
      body: JSON.stringify(PAYLOAD),
    });
  } catch (err) {
    console.error('❌ Network error:', err instanceof Error ? err.message : err);
    process.exit(1);
  }

  const json = await res.json().catch(() => ({}));
  const ok = res.status === 200 && json?.ok === true;
  const mark = ok ? '✅' : '❌';
  console.log(`${mark} POST /api/voicebridge/intake — status=${res.status}`);

  if (!ok) {
    console.error('   payload:', JSON.stringify(json, null, 2));
    process.exit(1);
  }

  console.log(`   note_id:            ${json.note_id}`);
  console.log(`   session_id:         ${json.session_id}`);
  console.log(`   processing_status:  ${json.processing_status}`);
  if (json.processing_error) {
    console.log(`   processing_error:   ${json.processing_error}`);
  }
  if (json.export_status !== undefined) {
    console.log(`   export_status:      ${json.export_status}`);
  }
  if (json.export_error) {
    console.log(`   export_error:       ${json.export_error}`);
  }

  if (json.processing_status === 'error') {
    console.warn(
      '\n⚠️  Note was created but processing failed. Inspect the note at',
      `${BASE}/app/notes/${json.note_id}`,
      'and click "Process note" to retry.',
    );
    process.exit(2);
  }

  if (json.export_status === 'error') {
    console.warn(
      '\n⚠️  Note processed but auto-export failed. Open the note and click Export to retry.',
    );
  }

  console.log(`\n   Inspect: ${BASE}/app/notes/${json.note_id}\n`);
  console.log(
    `   Open the note and confirm the Clean note starts with "Date: ${TODAY}" — that is the\n` +
      `   actual formatted date the server injects, not the "yes" preference flag. The\n` +
      `   Tasks section should list the action items implied by the smoke payload\n` +
      `   ("ship the demo", "push a hotfix", "review the deck"); if no tasks were\n` +
      `   detected the section reads "No tasks detected yet." and that is correct.\n`,
  );
};

main().catch((err) => {
  console.error('❌ Unexpected error:', err instanceof Error ? err.stack : err);
  process.exit(1);
});
