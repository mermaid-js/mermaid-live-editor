import { describe, expect, it } from 'vitest';
import { getFileName } from './export';

const withTitle = (title: string) => `---\ntitle: ${title}\n---\nflowchart LR\n  A --> B`;

describe('getFileName', () => {
  it('keeps the default name for a diagram without a title', () => {
    expect(getFileName('png', 'flowchart LR\n  A --> B')).toMatch(
      /^mermaid-diagram-\d{4}-\d{2}-\d{2}-\d{6}\.png$/
    );
  });

  it('names the file after the front matter title', () => {
    expect(getFileName('svg', withTitle('Order fulfillment'))).toMatch(
      /^order-fulfillment-\d{4}-\d{2}-\d{2}-\d{6}\.svg$/
    );
  });

  it('replaces characters that are not allowed in file names', () => {
    expect(getFileName('mmd', withTitle('"Q4: Plan / v2?"'))).toMatch(/^q4-plan-v2-\d{4}.*\.mmd$/);
  });

  it('keeps letters from other scripts', () => {
    expect(getFileName('png', withTitle('Ablauf für Bestellungen 注文'))).toMatch(
      /^ablauf-für-bestellungen-注文-\d{4}/
    );
  });

  it('falls back to the default name when the title has no letters or digits', () => {
    expect(getFileName('png', withTitle('"???"'))).toMatch(/^mermaid-diagram-\d{4}/);
    expect(getFileName('png', withTitle('"\u0301\u0301"'))).toMatch(/^mermaid-diagram-\d{4}/);
  });

  it('shortens very long titles', () => {
    const name = getFileName('png', withTitle('a'.repeat(300)));
    expect(name).toMatch(/^a{50}-\d{4}/);
  });

  it('never cuts a character in half when shortening', () => {
    const name = getFileName('png', withTitle(`${'a'.repeat(49)}𝐀𝐁`));
    expect(name).toMatch(/^a{49}𝐀-\d{4}/u);
  });

  it('keeps long titles in any script under the 255-byte file name limit', () => {
    const name = getFileName('png', withTitle('注文'.repeat(100)));
    expect(new TextEncoder().encode(name).length).toBeLessThanOrEqual(255);
  });
});
