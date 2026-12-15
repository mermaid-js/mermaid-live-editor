import { CORE_DEFAULTS } from '@mermaid-js/core/config';
import { diagramData } from '@mermaid-js/examples';
import mermaid from '@mermaid-js/mermaid-max';
import type { MermaidConfig, RenderResult } from 'mermaid';
import { describeDiagram } from './diagramTypes';

// v13 embeds icons in the SVG, including exports. Load only the packs used by the diagram.
const solid = async () => (await import('@iconify-json/fa7-solid')).icons;
mermaid.registerIconPacks([
  { name: 'logos', loader: async () => (await import('@iconify-json/logos')).icons },
  {
    name: 'material-icon-theme',
    loader: async () => (await import('@iconify-json/material-icon-theme')).icons
  },
  { name: 'fa', loader: solid },
  { name: 'fas', loader: solid },
  { name: 'far', loader: async () => (await import('@iconify-json/fa7-regular')).icons },
  { name: 'fab', loader: async () => (await import('@iconify-json/fa7-brands')).icons }
]);

export const render = (config: MermaidConfig, code: string, id: string): Promise<RenderResult> =>
  mermaid.render(id, code, { config });

export const parse = (code: string) => mermaid.parse(code);

/** Warm mermaid's lazy-loaded chunk for this code's diagram type; result ignored. */
export const prefetchDiagram = async (code: string): Promise<void> => {
  await mermaid.parse(code, { suppressErrors: true });
};

// Preserve the editor's v12 palette for existing diagrams. v13 uses one global default.
const reduxDiagrams = new Set([
  'agentflow',
  'class',
  'er',
  'flowchart',
  'requirement',
  'sequence',
  'state',
  'swimlane',
  'usecase',
  'venn'
]);
const globalDefaultTheme = CORE_DEFAULTS.theme ?? 'default';

export const getDefaultTheme = (diagramType: string): string =>
  reduxDiagrams.has(describeDiagram(diagramType)?.id ?? diagramType)
    ? 'redux-color'
    : globalDefaultTheme;

/** Dark counterpart of a default theme: redux themes have -dark variants, anything else uses `dark`. */
export const darkVariantOf = (theme: string): string => {
  if (theme.includes('dark')) {
    return theme;
  }
  return theme.startsWith('redux') ? theme.replace('redux', 'redux-dark') : 'dark';
};

const managedThemes = new Set([
  globalDefaultTheme,
  darkVariantOf(globalDefaultTheme),
  'redux-color',
  'redux-dark-color'
]);

/** Whether the editor may replace this theme (a missing theme counts as managed). */
export const isManagedTheme = (theme: unknown): boolean =>
  theme === undefined || (typeof theme === 'string' && managedThemes.has(theme));

type DiagramDefinition = (typeof diagramData)[number];

export type SampleExample = DiagramDefinition['examples'][number];

const isValidDiagram = (diagram: DiagramDefinition): diagram is Required<DiagramDefinition> => {
  return Boolean(diagram.name && diagram.examples && diagram.examples.length > 0);
};

export const getSampleDiagrams = (): Record<string, SampleExample[]> => {
  const samples: Record<string, SampleExample[]> = {};
  for (const diagram of diagramData.filter((d) => isValidDiagram(d))) {
    // The default example comes first, so it is loaded when clicking the
    // diagram name and shown at the top of the example dropdown.
    samples[diagram.name.replace(/ (Diagram|Chart|Graph)/, '')] = [...diagram.examples].sort(
      (a, b) => Number(b.isDefault ?? false) - Number(a.isDefault ?? false)
    );
  }
  // The v13 beta examples omit Swimlane, which the editor already offered in v12.
  samples.Swimlane ??= [
    {
      title: 'Order fulfillment',
      isDefault: true,
      code: `swimlane-beta LR
  subgraph Customer
    Order[Place order]
    Receive[Receive parcel]
  end
  subgraph Warehouse
    Pack[Pack items]
    Ship[Ship parcel]
  end
  Order --> Pack --> Ship --> Receive`
    }
  ];
  return samples;
};
