import { createLanguageService } from '@mermaid-js/language-service';
import { beforeAll, describe, expect, it } from 'vitest';
import { sourceIndex } from './sourceIndex';

const service = createLanguageService();
beforeAll(async () => service.preload({ types: ['flowchart', 'sequence'] }));

const flow = 'flowchart TD\n  A --> B\n  B[Start] --> C\n  B --> D';
const indexFlow = () =>
  sourceIndex(
    service.update('flow', flow),
    new Set(['n:A', 'n:B', 'n:C', 'n:D', 'e:A>B', 'e:B>C', 'e:B>D'])
  );

describe('source navigation', () => {
  it('prefers a labeled node over an earlier bare mention and preserves references', () => {
    const index = indexFlow();
    const source = index.source('n:B');
    expect(source?.text).toBe('B[Start]');
    expect(source?.references).toHaveLength(3);
    const start = flow.lastIndexOf('B');
    expect(index.ids({ start, end: start })).toEqual(['n:B']);
  });
  it('maps the arrow to the edge, without offering references for its first endpoint', () => {
    const index = indexFlow();
    const start = flow.indexOf('->');
    expect(index.ids({ start, end: start })).toEqual(['e:A>B']);
    expect(index.source('e:A>B')).toMatchObject({ text: 'A --> B', references: [] });
    expect(index.source('missing')).toBeUndefined();
    expect(index.ids({ start: 0, end: 0 })).toEqual([]);
  });
  it('links a selection to every enclosed shape, including repeated mentions', () => {
    const index = indexFlow();
    expect(new Set(index.ids({ start: flow.indexOf('B['), end: flow.length }))).toEqual(
      new Set(['n:B', 'n:C', 'n:D', 'e:B>C', 'e:B>D'])
    );
    const start = flow.indexOf('Start');
    expect(index.ids({ start, end: start + 3 })).toEqual(['n:B']);
  });
  it('keeps an exact drawn id ahead of its unsuffixed fallback', () => {
    const doc = service.update('flow', flow);
    const index = sourceIndex(doc, new Set(['n:B', 'n:B@2']));
    const start = flow.indexOf('Start');
    expect(index.ids({ start, end: start })).toEqual(['n:B@2']);
    expect(index.source('n:B')?.text).toBe('B');
  });
  it('links a sequence message without confusing it with its sender', () => {
    const code = 'sequenceDiagram\n  Alice->>Bob: Hello';
    const index = sourceIndex(
      service.update('sequence', code),
      new Set(['p:Alice', 'm:Alice>Bob'])
    );
    expect(index.source('m:Alice>Bob')).toMatchObject({
      text: 'Alice->>Bob: Hello',
      references: []
    });
  });
});
