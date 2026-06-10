import 'server-only';

// Single source of truth for the human-readable "today" date used inside
// processed notes and Notion exports. Always resolved against the
// configured APP_TIMEZONE so a note recorded by a user in Costa Rica
// doesn't get tagged with UTC's date when the run hits the server right
// before midnight local time.

const DEFAULT_TIMEZONE = 'America/Costa_Rica';

export function resolveTimezone(): string {
  const raw = (process.env.APP_TIMEZONE ?? '').trim();
  return raw.length > 0 ? raw : DEFAULT_TIMEZONE;
}

/**
 * Format `now` (or the current instant) as "May 24, 2026" in the
 * configured `APP_TIMEZONE`. Stable across providers — the AI never
 * decides what today is.
 */
export function getFormattedTodayDate(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: resolveTimezone(),
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(now);
}
