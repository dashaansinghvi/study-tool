# VoiceBridge

Voice-note-to-workspace assistant. Record a voice note → ToughTongueAI transcribes → Claude turns it into a clean structured note (summary, tasks, action candidates) → export to Notion.

Built for the TETR AI voice startup hackathon.

## Quick links

- **Setup:** [docs/setup.md](docs/setup.md)
- **Architecture & data model:** [docs/architecture.md](docs/architecture.md)
- **API contracts (read before writing frontend code):** [docs/api-contracts.md](docs/api-contracts.md)
- **Env variables:** [docs/env.md](docs/env.md)

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind 4 · Supabase · Anthropic Claude · ToughTongueAI · Notion · Vercel.

## Current phase

See `Phased build sequence` in [docs/architecture.md](docs/architecture.md) for what is built and what is next.
