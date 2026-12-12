/**
 * The restaurant's wall clock.
 *
 * Servers (Vercel, Neon) run in UTC, so "today" taken from the server is the
 * UTC day - which in India starts at 05:30. Without this, an order placed at
 * 01:00 IST was numbered as part of the previous day and the dashboard's
 * "today" counted the previous evening's service until mid-morning.
 *
 * One zone per deployment, set by APP_TIMEZONE (an IANA name such as
 * "Asia/Kolkata" or "Europe/London"). Server-only: it reads process.env.
 */
const DEFAULT_TIMEZONE = 'Asia/Kolkata';

let cached: string | null = null;

/** The configured IANA time zone, falling back to Asia/Kolkata if unset or invalid. */
export function appTimeZone(): string {
  if (cached) return cached;
  const wanted = process.env.APP_TIMEZONE?.trim() || DEFAULT_TIMEZONE;
  try {
    // Throws RangeError for a name the runtime does not know.
    new Intl.DateTimeFormat('en-US', { timeZone: wanted });
    cached = wanted;
  } catch {
    console.warn(
      `[time] APP_TIMEZONE "${wanted}" is not a valid IANA time zone; using ${DEFAULT_TIMEZONE}.`,
    );
    cached = DEFAULT_TIMEZONE;
  }
  return cached;
}

/** The local calendar day as "YYMMDD" (e.g. "261213"), in the app's time zone. */
export function localDayKey(at: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: appTimeZone(),
    year: '2-digit',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(at);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '00';
  return `${get('year')}${get('month')}${get('day')}`;
}
