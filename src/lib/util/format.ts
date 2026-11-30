export const formatJSON = (data: unknown): string => JSON.stringify(data, undefined, 2);

const pad2 = (value: number): string => String(value).padStart(2, '0');

/** Formats a date as `YYYY-MM-DD-HHmmss` in local time for export filenames. */
export const formatTimestamp = (date: Date = new Date()): string =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}-${pad2(date.getHours())}${pad2(date.getMinutes())}${pad2(date.getSeconds())}`;

const relativeTimeFormatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

const RELATIVE_UNITS: readonly [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 60 * 60],
  ['month', 30 * 24 * 60 * 60],
  ['day', 24 * 60 * 60],
  ['hour', 60 * 60],
  ['minute', 60]
];

/** Formats a timestamp in milliseconds relative to `now` (e.g. "2 minutes ago"). */
export const formatRelativeTime = (timeMs: number, nowMs: number = Date.now()): string => {
  const diffSeconds = Math.round((timeMs - nowMs) / 1000);
  const absSeconds = Math.abs(diffSeconds);
  if (absSeconds < 45) {
    return diffSeconds <= 0 ? 'a few seconds ago' : 'in a few seconds';
  }
  for (const [unit, secondsInUnit] of RELATIVE_UNITS) {
    if (absSeconds >= secondsInUnit) {
      return relativeTimeFormatter.format(Math.round(diffSeconds / secondsInUnit), unit);
    }
  }
  return relativeTimeFormatter.format(diffSeconds, 'second');
};
