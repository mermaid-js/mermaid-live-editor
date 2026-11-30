import { afterEach, describe, expect, it, vi } from 'vitest';
import { debounce } from './debounce';
import { formatJSON, formatRelativeTime, formatTimestamp } from './format';
import { matchesDomain } from './migration/domainMigration';
import { createUUID, isValidUUID } from './uuid';

describe('debounce', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('invokes with the latest arguments after the delay', () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const debounced = debounce(fn, 100);

    debounced('a');
    vi.advanceTimersByTime(50);
    debounced('b');
    vi.advanceTimersByTime(99);
    expect(fn).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith('b');
  });

  it('cancels pending invocations', () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const debounced = debounce(fn, 100);

    debounced('a');
    debounced.cancel();
    vi.advanceTimersByTime(200);
    expect(fn).not.toHaveBeenCalled();
  });
});

describe('format helpers', () => {
  it('formats JSON with 2-space indentation', () => {
    expect(formatJSON({ theme: 'dark' })).toBe('{\n  "theme": "dark"\n}');
  });

  it('formats local timestamps as YYYY-MM-DD-HHmmss', () => {
    const date = new Date(2026, 10, 5, 9, 4, 7);
    expect(formatTimestamp(date)).toBe('2026-11-05-090407');
  });

  it('formats relative timestamps', () => {
    const now = 1_700_000_000_000;
    expect(formatRelativeTime(now - 10_000, now)).toBe('a few seconds ago');
    expect(formatRelativeTime(now - 5 * 60_000, now)).toBe('5 minutes ago');
    expect(formatRelativeTime(now - 3 * 3_600_000, now)).toBe('3 hours ago');
  });
});

describe('uuid helpers', () => {
  it('creates valid v4 UUIDs and validates UUID strings', () => {
    const id = createUUID();
    expect(isValidUUID(id)).toBe(true);
    expect(isValidUUID('not-a-uuid')).toBe(false);
  });
});

describe('matchesDomain', () => {
  it('matches exact hostnames and subdomains without matching suffix spoofs', () => {
    expect(matchesDomain('mermaid.ai', 'mermaid.ai')).toBe(true);
    expect(matchesDomain('docs.mermaid.ai', 'mermaid.ai')).toBe(true);
    expect(matchesDomain('evil-mermaid.ai', 'mermaid.ai')).toBe(false);
  });
});
