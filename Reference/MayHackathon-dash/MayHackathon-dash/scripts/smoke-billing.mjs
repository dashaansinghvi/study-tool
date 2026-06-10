#!/usr/bin/env node
// VoiceBridge — billing routes smoke test (no secrets needed).
//
// Verifies that the billing surface is wired sensibly even when nobody is
// signed in and Stripe isn't configured:
//   - GET  /api/billing/status     → 401 unauthorized
//   - POST /api/billing/checkout   → 401 unauthorized OR 503 not_configured
//   - POST /api/billing/webhook    → 401 (no signature) OR 503 (no config)
//   - GET  /app/billing            → 307 redirect (auth gate)
//
// USAGE:
//   export VOICEBRIDGE_BASE_URL='https://<vercel-domain>'  # defaults to localhost:3000
//   node scripts/smoke-billing.mjs

const BASE = process.env.VOICEBRIDGE_BASE_URL ?? 'http://localhost:3000';

const checks = [];
let failures = 0;

function check(name, pass, detail) {
  const mark = pass ? '✓' : '✗';
  console.log(`${mark} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!pass) failures += 1;
  checks.push({ name, pass, detail });
}

async function jsonOrEmpty(res) {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

console.log(`\nVoiceBridge billing smoke test → ${BASE}\n`);

{
  const res = await fetch(`${BASE}/api/billing/status`);
  const body = await jsonOrEmpty(res);
  check(
    'GET /api/billing/status rejects when unauthenticated',
    res.status === 401 && body?.error?.code === 'unauthorized',
    `status=${res.status}`,
  );
}

{
  const res = await fetch(`${BASE}/api/billing/checkout`, { method: 'POST' });
  const body = await jsonOrEmpty(res);
  const ok =
    (res.status === 401 && body?.error?.code === 'unauthorized') ||
    (res.status === 503 && body?.error?.code === 'not_configured');
  check(
    'POST /api/billing/checkout rejects when unauthenticated or unconfigured',
    ok,
    `status=${res.status} code=${body?.error?.code ?? '?'}`,
  );
}

{
  // No signature header. Either Stripe is unconfigured → 503, or it's
  // configured but the signature is missing → 401.
  const res = await fetch(`${BASE}/api/billing/webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  const body = await jsonOrEmpty(res);
  const ok =
    (res.status === 401 && body?.error?.code === 'unauthorized') ||
    (res.status === 503 && body?.error?.code === 'not_configured');
  check(
    'POST /api/billing/webhook refuses unsigned / unconfigured requests',
    ok,
    `status=${res.status} code=${body?.error?.code ?? '?'}`,
  );
}

{
  // Redirect away from /app/billing when unauthed. Use manual mode so fetch
  // doesn't follow it.
  const res = await fetch(`${BASE}/app/billing`, { redirect: 'manual' });
  check(
    'GET /app/billing redirects unauthenticated users',
    res.status === 307 || res.status === 302 || res.status === 308,
    `status=${res.status}`,
  );
}

console.log(`\n${checks.length - failures}/${checks.length} passed`);
process.exit(failures > 0 ? 1 : 0);
