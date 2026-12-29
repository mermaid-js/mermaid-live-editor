import { createLanguageService } from '@mermaid-js/language-service';
import { beforeAll, describe, expect, it } from 'vitest';
import { sourceIndex } from './sourceIndex';

const service = createLanguageService();
beforeAll(async () =>
  service.preload({
    types: ['flowchart', 'sequence', 'class', 'state', 'er', 'mindmap', 'pie', 'gantt']
  })
);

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

describe('label ranges via DocumentSnapshot.labelOf', () => {
  const label = (type: string, code: string, id: string) => {
    const doc = service.update(type, code);
    const found = doc.labelOf(id);
    return found && code.slice(found.textRange.start, found.textRange.end);
  };
  const flowchart = [
    'flowchart TD',
    '  A[Christmas] -->|Get money| B(Go shopping)',
    '  B --> C{"Let me think"}',
    '  C -- Two --> E[fa:fa-car Car]',
    '  F["`**Bold** text`"]',
    '  D'
  ].join('\n');

  it('selects node and edge labels without the labels of connected nodes', () => {
    expect(label('flow', flowchart, 'n:A')).toBe('Christmas');
    expect(label('flow', flowchart, 'e:A>B')).toBe('Get money');
    expect(label('flow', flowchart, 'n:B')).toBe('Go shopping');
    expect(label('flow', flowchart, 'e:C>E')).toBe('Two');
    expect(label('flow', flowchart, 'n:E')).toBe('fa:fa-car Car');
  });
  it('resolves a later labeled mention via labelSource', () => {
    expect(label('flow-redecl', flow, 'n:B')).toBe('Start');
  });
  it('keeps quotes and Markdown backticks out of the selection', () => {
    expect(label('flow', flowchart, 'n:C')).toBe('Let me think');
    expect(label('flow', flowchart, 'n:F')).toBe('**Bold** text');
  });
  it('finds no label for an unlabeled node or edge', () => {
    expect(label('flow', flowchart, 'n:D')).toBeUndefined();
    expect(label('flow', flowchart, 'e:B>C')).toBeUndefined();
  });
  it('drops the colon before class, state and sequence labels', () => {
    expect(label('class', 'classDiagram\n  Animal <|-- Duck : inherits', 'e:Animal>Duck')).toBe(
      'inherits'
    );
    expect(label('state', 'stateDiagram-v2\n  [*] --> Still : start', 'e:[*]start>Still')).toBe(
      'start'
    );
    const sequence = 'sequenceDiagram\n  Alice->>Bob: Hello Bob\n  Note right of Bob: Thinking';
    expect(label('sequence', sequence, 'm:Alice>Bob')).toBe('Hello Bob');
    expect(label('sequence', sequence, 'note:1')).toBe('Thinking');
  });
  it('selects mindmap labels including bare nodes', () => {
    const mindmap = 'mindmap\n  root((Holidays))\n    A[Plan trip]\n      Book flights';
    expect(label('mindmap', mindmap, 'n:root')).toBe('Holidays');
    expect(label('mindmap', mindmap, 'n:A')).toBe('Plan trip');
    expect(label('mindmap', mindmap, 'n:Book flights')).toBe('Book flights');
  });
  it('selects labels across ER, pie and gantt diagrams too', () => {
    expect(label('er', 'erDiagram\n  CUSTOMER ||--o{ ORDER : places', 'e:CUSTOMER>ORDER')).toBe(
      'places'
    );
    expect(label('pie', 'pie title Pets\n  "Dogs" : 40', 'slice:Dogs')).toBe('Dogs');
    expect(label('gantt', 'gantt\n  section Build\n  Ship it :a1, 2026-01-01, 2d', 't:a1')).toBe(
      'Ship it'
    );
  });
});
