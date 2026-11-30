import { afterEach, describe, expect, it, vi } from 'vitest';
import { debounce } from './debounce';
import { matchesDomain } from './migration/domainMigration';
import { formatJSON } from './serde';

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

describe('formatJSON', () => {
  it('formats JSON with 2-space indentation', () => {
    expect(formatJSON({ theme: 'dark' })).toBe('{\n  "theme": "dark"\n}');
  });
});

describe('matchesDomain', () => {
  it('matches exact hostnames and subdomains without matching suffix spoofs', () => {
    expect(matchesDomain('mermaid.ai', 'mermaid.ai')).toBe(true);
    expect(matchesDomain('docs.mermaid.ai', 'mermaid.ai')).toBe(true);
    expect(matchesDomain('evil-mermaid.ai', 'mermaid.ai')).toBe(false);
  });
});
