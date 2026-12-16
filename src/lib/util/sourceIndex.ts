import type { DocumentSnapshot, Range } from '@mermaid-js/language-service';

export interface SourceTarget {
  id: string;
  range: Range;
  references: readonly Range[];
  text: string;
}

// A repeated mention (n:B@2) usually shares the first shape (n:B). Some diagrams
// draw the numbered id itself. Literal @ in names is encoded as %40.
export const sourceIndex = (doc: DocumentSnapshot, drawn: ReadonlySet<string>) => {
  const ranges = new Map<string, Range[]>();
  for (const id of drawn) {
    const first = doc.rangeOf(id);
    if (!first) continue;
    const mentions = [first];
    ranges.set(id, mentions);
    if (/@\d+$/.test(id)) continue;
    for (let n = 2; ; n++) {
      const repeated = `${id}@${n}`;
      const range = doc.rangeOf(repeated);
      if (!range) break;
      if (!drawn.has(repeated)) mentions.push(range);
    }
  }

  const ids = ({ start, end }: Range): string[] => {
    if (start !== end) {
      const matches: string[] = [];
      for (const [id, mentions] of ranges) {
        if (mentions.some((r) => r.start >= start && r.end <= end)) matches.push(id);
      }
      if (matches.length) return matches;
    }
    for (const id of doc.astAt(start)) {
      if (ranges.has(id)) return [id];
      const first = id.replace(/@\d+$/, '');
      if (ranges.has(first)) return [first];
    }
    return [];
  };

  const source = (id: string): SourceTarget | undefined => {
    const mentions = ranges.get(id);
    if (!mentions) return;
    const first = mentions[0];
    // An edge or message can start at exactly the same offset as its sender.
    // Only expose references belonging to the clicked symbol itself.
    const references = doc.astAt(first.start)[0] === id ? doc.references(first.start) : [];
    const ends = new Map(references.map((ref) => [ref.start, ref.end]));
    const range = id.startsWith('n:')
      ? (mentions.find((r) => (ends.get(r.start) ?? r.end) < r.end) ?? first)
      : first;
    return { id, range, references, text: doc.text.slice(range.start, range.end) };
  };

  return { ids, source };
};

export const indexDiagram = (svg: SVGSVGElement, doc: DocumentSnapshot) => {
  const shapes = new Map<string, Element[]>();
  const edges = new Map<string, string>();
  for (const el of svg.querySelectorAll('[data-ast]')) {
    const id = el.getAttribute('data-ast');
    if (!id) continue;
    const edge = el.getAttribute('data-id');
    if (edge && el.classList.contains('edge')) edges.set(edge, id);
    const group = shapes.get(id) ?? [];
    group.push(el);
    shapes.set(id, group);
  }
  const index = sourceIndex(doc, new Set(shapes.keys()));
  // Flowchart labels sit in their own SVG layer, linked to paths by data-id.
  for (const label of svg.querySelectorAll('.edgeLabel[data-id]:not([data-ast])')) {
    const id = edges.get(label.getAttribute('data-id') ?? '');
    if (id) shapes.get(id)?.push(label);
  }
  const idAt = (event: Event) => {
    if (!(event.target instanceof Element)) return;
    const el = event.target.closest('[data-ast],.edgeLabel[data-id]');
    return el?.getAttribute('data-ast') ?? edges.get(el?.getAttribute('data-id') ?? '');
  };
  return { shapes, index, idAt };
};
