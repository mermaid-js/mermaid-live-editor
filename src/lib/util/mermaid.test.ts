import mermaid from '@mermaid-js/mermaid-max';
import { describe, expect, it, vi } from 'vitest';
import {
  darkVariantOf,
  defaultTheme,
  getSampleDiagrams,
  isManagedTheme,
  isMermaidCode,
  parse,
  render
} from './mermaid';

describe('defaultTheme', () => {
  it("is mermaid's global default theme", () => {
    expect(defaultTheme).toBe('default');
  });
});

describe('darkVariantOf', () => {
  it.each([
    ['redux-color', 'redux-dark-color'],
    ['redux', 'redux-dark'],
    ['redux-dark-color', 'redux-dark-color'],
    ['default', 'dark'],
    ['forest', 'dark']
  ])('%s → %s', (theme, dark) => {
    expect(darkVariantOf(theme)).toBe(dark);
  });
});

describe('isManagedTheme', () => {
  it('treats a missing theme and mermaid’s light/dark defaults as editor-managed', () => {
    for (const theme of [undefined, 'default', 'dark']) {
      expect(isManagedTheme(theme), String(theme)).toBe(true);
    }
  });

  it('treats any other theme (including redux-color) as the user’s choice', () => {
    for (const theme of [
      'forest',
      'neutral',
      'neo',
      'base',
      'redux',
      'redux-color',
      'redux-dark-color',
      42
    ]) {
      expect(isManagedTheme(theme), String(theme)).toBe(false);
    }
  });
});

describe('getSampleDiagrams', () => {
  const samples = getSampleDiagrams();

  it('should return at least one example per diagram', () => {
    expect(Object.keys(samples).length).toBeGreaterThan(0);
    for (const [name, examples] of Object.entries(samples)) {
      expect(examples.length, `${name} should have at least one example`).toBeGreaterThan(0);
      for (const example of examples) {
        expect(example.title, `${name} has an example without a title`).toBeTruthy();
        expect(example.code, `${name} example "${example.title}" has no code`).toBeTruthy();
      }
    }
  });

  it('should list the default example first', () => {
    for (const [name, examples] of Object.entries(samples)) {
      expect(examples[0].isDefault, `${name} should have its default example first`).toBe(true);
    }
  });

  it('includes a Swimlane sample', () => {
    expect(samples.Swimlane?.length).toBeGreaterThan(0);
  });
});

describe('isMermaidCode', () => {
  it('accepts valid mermaid diagram snippets', () => {
    expect(isMermaidCode('graph LR\n  A-->B')).toBe(true);
    expect(isMermaidCode('sequenceDiagram\n  Alice->>Bob: Hi')).toBe(true);
    expect(isMermaidCode('zenuml\n  A->B: hi')).toBe(true);
  });

  it('rejects non-mermaid text', () => {
    expect(isMermaidCode('')).toBe(false);
    expect(isMermaidCode('   ')).toBe(false);
    expect(isMermaidCode('just some text')).toBe(false);
    expect(isMermaidCode('https://mermaid.js.org')).toBe(false);
  });
});

const twoEdgeFlowchart = 'flowchart TD\n  A --> B --> C';

describe('parse', () => {
  it('applies changes to maxEdges', async () => {
    await expect(parse(twoEdgeFlowchart, { maxEdges: 1 })).rejects.toThrow(/edge limit exceeded/i);
    await expect(parse(twoEdgeFlowchart, { maxEdges: 10 })).resolves.toMatchObject({
      diagramType: 'flowchart-v2'
    });
  });

  it('honors per-diagram config limits such as maxTextSize', async () => {
    const code = 'flowchart TD\n  A --> B';
    await expect(parse(code, { maxTextSize: 5 })).rejects.toThrow(/maxTextSize/);
    await expect(parse(code, { maxTextSize: 100 })).resolves.toMatchObject({
      diagramType: 'flowchart-v2'
    });
  });
});

describe('render', () => {
  it('applies both increases and decreases to maxEdges', async () => {
    await expect(render({ maxEdges: 1 }, twoEdgeFlowchart, 'low')).rejects.toThrow(
      /edge limit exceeded/i
    );
    await expect(render({ maxEdges: 10 }, twoEdgeFlowchart, 'high')).resolves.toMatchObject({
      svg: expect.stringContaining('<svg')
    });
    await expect(render({ maxEdges: 1 }, twoEdgeFlowchart, 'low-again')).rejects.toThrow(
      /edge limit exceeded/i
    );
  });

  it('restores the default when maxEdges is removed', async () => {
    await expect(render({ maxEdges: 1 }, twoEdgeFlowchart, 'limited')).rejects.toThrow(
      /edge limit exceeded/i
    );
    await expect(render({}, twoEdgeFlowchart, 'restored')).resolves.toMatchObject({
      svg: expect.stringContaining('<svg')
    });
  });

  it('keeps theme and securityLevel in the render config', async () => {
    const initialize = vi.spyOn(mermaid, 'initialize');
    try {
      const { svg } = await render(
        {
          maxEdges: 3,
          securityLevel: 'strict',
          theme: 'base',
          themeVariables: { primaryColor: '#123abc' }
        },
        twoEdgeFlowchart,
        'themed'
      );
      expect(initialize).toHaveBeenCalledExactlyOnceWith({ maxEdges: 3 });
      expect(svg).toContain('<svg');
      expect(svg).toContain('#123abc');
    } finally {
      initialize.mockRestore();
    }
  });

  it.each(['elk', 'tidy-tree'])('loads %s and embeds label icons', async (layout) => {
    const { svg, warnings } = await render(
      { layout },
      'flowchart TD\nA[fa:fa-car Car] --> B',
      'test'
    );
    expect(warnings).toEqual([]);
    expect(svg).toContain('<svg');
    expect(svg).not.toContain('fa:fa-car');
  });
});
