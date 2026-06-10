import { NextResponse } from 'next/server';

// Scaffolded behind FEATURE_TTAI_WEBHOOK flag. The happy path is client-driven fetch
// via /api/sessions/ingest — do not invest hackathon time implementing this.
// TODO(post-hackathon): verify x-ttai-signature HMAC + idempotent ingest by external_session_id.
export async function POST() {
  if (process.env.FEATURE_TTAI_WEBHOOK !== 'true') {
    return NextResponse.json(
      { error: { code: 'not_implemented', message: 'TTAI webhook is scaffold-only.' } },
      { status: 501 },
    );
  }
  return NextResponse.json(
    { error: { code: 'not_implemented', message: 'Webhook implementation pending.' } },
    { status: 501 },
  );
}
