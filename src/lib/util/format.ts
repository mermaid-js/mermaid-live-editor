export const formatJSON = (data: unknown): string => JSON.stringify(data, undefined, 2);

const pad2 = (value: number): string => String(value).padStart(2, '0');

/** Formats a date as `YYYY-MM-DD-HHmmss` in local time for export filenames. */
export const formatTimestamp = (date: Date = new Date()): string =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}-${pad2(date.getHours())}${pad2(date.getMinutes())}${pad2(date.getSeconds())}`;

const relativeTimeFormatter = new Intl.RelativeTimeFormat('en', { numeric: 'always' });

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const MONTH = 30 * DAY;
const YEAR = 365 * DAY;

/** Formats a timestamp in milliseconds relative to `now` (e.g. "2 minutes ago"). */
export const formatRelativeTime = (timeMs: number, nowMs: number = Date.now()): string => {
  if (!Number.isFinite(timeMs) || !Number.isFinite(nowMs)) {
    return '';
  }
  const diffSeconds = Math.round((timeMs - nowMs) / 1000);
  const absSeconds = Math.abs(diffSeconds);
  const sign = diffSeconds < 0 ? -1 : 1;

  if (absSeconds < 45) {
    return diffSeconds <= 0 ? 'a few seconds ago' : 'in a few seconds';
  }
  if (absSeconds < 90) {
    return relativeTimeFormatter.format(sign, 'minute');
  }
  if (absSeconds < 45 * MINUTE) {
    return relativeTimeFormatter.format(Math.round(diffSeconds / MINUTE), 'minute');
  }
  if (absSeconds < 90 * MINUTE) {
    return relativeTimeFormatter.format(sign, 'hour');
  }
  if (absSeconds < 22 * HOUR) {
    return relativeTimeFormatter.format(Math.round(diffSeconds / HOUR), 'hour');
  }
  if (absSeconds < 36 * HOUR) {
    return relativeTimeFormatter.format(sign, 'day');
  }
  if (absSeconds < 26 * DAY) {
    return relativeTimeFormatter.format(Math.round(diffSeconds / DAY), 'day');
  }
  if (absSeconds < 45 * DAY) {
    return relativeTimeFormatter.format(sign, 'month');
  }
  if (absSeconds < 320 * DAY) {
    return relativeTimeFormatter.format(Math.round(diffSeconds / MONTH), 'month');
  }
  if (absSeconds < 548 * DAY) {
    return relativeTimeFormatter.format(sign, 'year');
  }
  return relativeTimeFormatter.format(Math.round(diffSeconds / YEAR), 'year');
};
