import type { MermaidConfig } from 'mermaid';
import { render as renderDiagram } from './mermaid';

export interface PlacedDiagram {
  diagramType?: string;
  graphDiv?: SVGSVGElement;
}

/**
 * Renders the diagram and places the resulting SVG into the container,
 * enabling Mermaid's built-in hand-drawn plugin when `rough` is set.
 * Shared by the store-bound View and the standalone EmbedView.
 *
 * @returns The detected diagram type and the placed SVG element (absent when
 *   mermaid returned an empty render).
 */
export const renderAndPlaceDiagram = async ({
  code,
  config,
  container,
  onCodeChange,
  rough,
  viewId
}: {
  code: string;
  config: MermaidConfig;
  container: HTMLDivElement;
  onCodeChange?: (nextCode: string) => Promise<void> | void;
  rough: boolean;
  viewId: string;
}): Promise<PlacedDiagram> => {
  delete container.dataset.processed;
  const renderConfig = rough ? ({ ...config, handDrawn: true } as MermaidConfig) : config;
  const { svg, bindFunctions, diagramType } = await renderDiagram(renderConfig, code, viewId);
  if (svg.length === 0) {
    return { diagramType };
  }
  container.innerHTML = svg;
  const graphDiv = container.querySelector<SVGSVGElement>(':scope > svg');
  if (!graphDiv) {
    throw new Error('graph-div not found');
  }
  graphDiv.setAttribute('height', '100%');
  graphDiv.style.maxWidth = '100%';
  if (bindFunctions) {
    bindFunctions(
      container,
      onCodeChange
        ? {
            rerender: async (nextCode) => {
              await onCodeChange(nextCode);
            },
            source: code
          }
        : undefined
    );
  }
  return { diagramType, graphDiv };
};
