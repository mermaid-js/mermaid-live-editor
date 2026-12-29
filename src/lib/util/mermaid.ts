import { CORE_DEFAULTS } from '@mermaid-js/core/config';
import { diagramData } from '@mermaid-js/examples';
import mermaid from '@mermaid-js/mermaid-max';
import type { MermaidConfig, RenderResult } from 'mermaid';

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

let lastLimitsKey = '{}';

const syncLimits = (config?: MermaidConfig) => {
  const limits = (config as { limits?: unknown } | undefined)?.limits;
  const limitsConfig = {
    ...(limits !== undefined && { limits }),
    ...(config?.maxEdges !== undefined && { maxEdges: config.maxEdges }),
    ...(config?.maxTextSize !== undefined && { maxTextSize: config.maxTextSize })
  };
  const key = JSON.stringify(limitsConfig);
  if (key !== lastLimitsKey) {
    mermaid.initialize(limitsConfig as MermaidConfig);
    lastLimitsKey = key;
  }
};

export const render = (config: MermaidConfig, code: string, id: string): Promise<RenderResult> => {
  syncLimits(config);
  return mermaid.render(id, code, { config });
};

export const parse = (code: string, config?: MermaidConfig) => {
  syncLimits(config);
  return mermaid.parse(code);
};

/** Whether `text` starts like a known mermaid diagram (no full parse). */
export const isMermaidCode = (text: string): boolean => {
  try {
    mermaid.detectType(text);
    return true;
  } catch {
    return false;
  }
};

/** Warm mermaid's lazy-loaded chunk for this code's diagram type; result ignored. */
export const prefetchDiagram = async (code: string): Promise<void> => {
  await mermaid.parse(code, { suppressErrors: true });
};

export const defaultTheme = CORE_DEFAULTS.theme ?? 'default';

/** Dark counterpart of a default theme: redux themes have -dark variants, anything else uses `dark`. */
export const darkVariantOf = (theme: string): string => {
  if (theme.includes('dark')) {
    return theme;
  }
  return theme.startsWith('redux') ? theme.replace('redux', 'redux-dark') : 'dark';
};

const managedThemes = new Set([defaultTheme, darkVariantOf(defaultTheme)]);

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
  // @mermaid-js/examples 13.0.0 omits Swimlane and ZenUML; ??= yields once a newer catalog ships them.
  samples.Swimlane ??= [
    {
      code: `swimlane-beta LR
  subgraph Customer
    Order[Place order]
    Receive[Receive parcel]
  end
  subgraph Warehouse
    Pack[Pack items]
    Ship[Ship parcel]
  end
  Order --> Pack --> Ship --> Receive`,
      isDefault: true,
      title: 'Order fulfillment'
    }
  ];
  samples.ZenUML ??= [
    {
      code: `zenuml
    title Order Service
    @Actor Client #FFEBE6
    @Boundary OrderController #0747A6
    @EC2 <<BFF>> OrderService #E3FCEF
    group BusinessService {
      @Lambda PurchaseService
      @AzureFunction InvoiceService
    }

    @Starter(Client)
    // \`POST /orders\`
    OrderController.post(payload) {
      OrderService.create(payload) {
        order = new Order(payload)
        if(order != null) {
          par {
            PurchaseService.createPO(order)
            InvoiceService.createInvoice(order)
          }
        }
      }
    }`,
      isDefault: true,
      title: 'Order Service'
    }
  ];
  return samples;
};
