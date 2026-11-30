import { describe, expect, it } from 'vitest';
import { matchesDomain } from './migration/domainMigration';
import { formatJSON } from './serde';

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
