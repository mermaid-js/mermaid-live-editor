import { describe, expect, it, vi } from 'vitest';
import { render as renderDiagram } from './mermaid';
import { renderAndPlaceDiagram } from './renderView';

vi.mock('./mermaid', () => ({
  render: vi.fn()
}));

const renderMock = vi.mocked(renderDiagram);

describe('renderAndPlaceDiagram', () => {
  it('passes handDrawn: true to mermaid and binds functions when rough is enabled', async () => {
    const bindFunctions = vi.fn();
    renderMock.mockResolvedValueOnce({
      bindFunctions,
      diagramType: 'flowchart',
      height: 100,
      svg: '<svg id="graph-1"></svg>',
      warnings: [],
      width: 200
    });

    const container = document.createElement('div');
    const placed = await renderAndPlaceDiagram({
      code: 'graph TD\n  A --> B',
      config: { theme: 'default' },
      container,
      rough: true,
      viewId: 'graph-1'
    });

    expect(renderMock).toHaveBeenCalledWith(
      { handDrawn: true, theme: 'default' },
      'graph TD\n  A --> B',
      'graph-1'
    );
    expect(placed.diagramType).toBe('flowchart');
    expect(placed.graphDiv?.getAttribute('height')).toBe('100%');
    expect(bindFunctions).toHaveBeenCalledTimes(1);
  });
});
