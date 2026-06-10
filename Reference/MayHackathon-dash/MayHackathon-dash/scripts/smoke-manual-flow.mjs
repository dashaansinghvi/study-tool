#!/usr/bin/env node
// VoiceBridge — manual-flow smoke test (Phase 3+).
//
// This is a semi-automated checklist. Supabase auth requires a session cookie,
// which curl alone cannot establish, and we're not pulling in puppeteer for a
// hackathon. So: you sign in in a browser, copy the cookie, then this script
// drives the manual-paste path end-to-end against the live dev server.
//
// USAGE:
//   1. Start the dev server in one terminal:
//        npm run dev
//   2. Sign in via the landing page (magic link) in a browser.
//   3. Open DevTools → Application → Cookies → copy the value of the cookie
//      whose name looks like `sb-<project-ref>-auth-token`.
//   4. Export it as one line (the whole `name=value`):
//        export SB_COOKIE='sb-<ref>-auth-token=<value>'
//   5. Run:
//        node scripts/smoke-manual-flow.mjs [base_url]
//
// Default base_url = http://localhost:3000.
//
// WHAT IT EXERCISES (Phase 3 happy path):
//   ✓ GET  /api/me                       — verifies auth
//   ✓ GET  /api/destinations             — list current destinations
//   ✓ POST /api/destinations             — auto-creates a demo destination if none exist
//   ✓ POST /api/sessions/ingest          — manual_paste creates session + draft note
//   ✓ POST /api/notes/:id/process        — runs Claude (or demo fallback)
//   ✓ POST /api/notes/:id/export         — real Notion if token set, demo_preview otherwise
//
// In demo mode (ENABLE_DEMO_FALLBACK=true), this works end-to-end with no
// Anthropic, no TTAI, and no Notion key.

const BASE = process.argv[2] ?? 'http://localhost:3000';
const COOKIE = process.env.SB_COOKIE;

const required = () => {
  if (!COOKIE) {
    console.error('❌ SB_COOKIE env var not set. See instructions at the top of this file.');
    process.exit(1);
  }
};

const req = async (method, path, body) => {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Cookie: COOKIE,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
};

const log = (label, ok, detail) => {
  console.log(`${ok ? '✅' : '❌'} ${label}${detail ? ` — ${detail}` : ''}`);
};

const main = async () => {
  required();
  console.log(`\nVoiceBridge smoke test → ${BASE}\n`);

  // 1. auth probe
  const me = await req('GET', '/api/me');
  log('GET /api/me', me.status === 200, `status=${me.status}`);
  if (me.status !== 200) {
    console.error('   Aborting — auth not established. Refresh SB_COOKIE.');
    process.exit(1);
  }

  // 2. list destinations
  const dests = await req('GET', '/api/destinations');
  log(
    'GET /api/destinations',
    dests.status === 200,
    `status=${dests.status} count=${dests.json?.destinations?.length ?? 0}`,
  );
  if (dests.status !== 200) {
    console.error('   payload:', JSON.stringify(dests.json, null, 2));
    process.exit(1);
  }

  // 3. create a destination if none exist (demo-friendly default)
  let destinationId = dests.json?.destinations?.[0]?.id;
  if (!destinationId) {
    const create = await req('POST', '/api/destinations', {
      provider: 'notion',
      name: 'Smoke test page',
      destination_type: 'page',
      external_id: '00000000-0000-0000-0000-000000000000',
      is_default: true,
    });
    log(
      'POST /api/destinations (auto-seed)',
      create.status === 200,
      `status=${create.status}`,
    );
    if (create.status !== 200) {
      console.error('   payload:', JSON.stringify(create.json, null, 2));
      process.exit(1);
    }
    destinationId = create.json?.destination?.id;
    console.log(`   destination.id=${destinationId}`);
  } else {
    console.log(`   reusing destination.id=${destinationId}`);
  }

  // 4. notion search probe (best-effort — demo mode returns canned results)
  const search = await req('GET', '/api/notion/search?q=demo');
  log(
    'GET /api/notion/search',
    search.status === 200 || search.status === 503,
    `status=${search.status} results=${search.json?.results?.length ?? 0}`,
  );

  // 5. ingest a manual paste
  const ingest = await req('POST', '/api/sessions/ingest', {
    source: 'manual_paste',
    transcript:
      'I need to remember to call mom tomorrow about her birthday plans, and ' +
      'I should book the dentist next week. Also working on the voice bridge demo.',
  });
  log('POST /api/sessions/ingest', ingest.status === 200, `status=${ingest.status}`);
  if (ingest.status !== 200) {
    console.error('   payload:', JSON.stringify(ingest.json, null, 2));
    process.exit(1);
  }
  const noteId = ingest.json?.note?.id;
  console.log(`   note.id=${noteId}`);

  // 6. process
  const processed = await req('POST', `/api/notes/${noteId}/process`, {});
  log(
    'POST /api/notes/:id/process',
    processed.status === 200,
    `status=${processed.status} model=${processed.json?.note?.model ?? '?'}`,
  );
  if (processed.status !== 200) {
    console.error('   payload:', JSON.stringify(processed.json, null, 2));
    process.exit(1);
  }

  // 7. export
  const exp = await req('POST', `/api/notes/${noteId}/export`, { destinationId });
  log(
    'POST /api/notes/:id/export',
    exp.status === 200,
    `status=${exp.status} export.status=${exp.json?.export?.status} demo_mode=${exp.json?.export?.demo_mode}`,
  );
  if (exp.status !== 200) {
    console.error('   payload:', JSON.stringify(exp.json, null, 2));
    process.exit(1);
  }

  console.log('\nDone.');
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
