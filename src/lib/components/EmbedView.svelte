<script lang="ts">
  import DiagramCanvas from '#lib/components/DiagramCanvas.svelte';
  import { TID } from '#lib/constants.js';
  import type { PanZoomState } from '#lib/util/panZoom.js';
  import type { PlacedDiagram } from '#lib/util/renderView.js';
  import type { MermaidConfig } from '@mermaid-js/mermaid-max';

  interface EmbedTrigger {
    pan?: { x: number; y: number };
    zoom?: number;
  }

  // Standalone, props-driven diagram canvas for the /embed widget.
  // Must never import the editor's state singleton: no localStorage, no URL
  // rewriting, no analytics.
  let {
    code,
    config,
    dark = false,
    grid = true,
    pan,
    panZoomState,
    rough = false,
    zoom
  }: {
    code: string;
    config: MermaidConfig;
    dark?: boolean;
    grid?: boolean;
    pan?: { x: number; y: number };
    panZoomState: PanZoomState;
    rough?: boolean;
    zoom?: number;
  } = $props();

  let activeCode = $derived(code);
  let error = $state<string | undefined>();
  const trigger = $derived<EmbedTrigger>({ pan, zoom });
  const viewportKey = $derived(`${pan?.x ?? ''},${pan?.y ?? ''},${zoom ?? ''}`);

  const handlePlaced = (
    { graphDiv }: PlacedDiagram,
    _renderTime: number,
    { pan: currentPan, zoom: currentZoom }: EmbedTrigger
  ) => {
    if (graphDiv) {
      panZoomState.updateElement(graphDiv, { pan: currentPan, zoom: currentZoom });
    }
    error = undefined;
  };

  const handleError = (error_: unknown) => {
    console.error('embed render failed', error_);
    error = error_ instanceof Error ? error_.message : String(error_);
  };
</script>

<DiagramCanvas
  code={activeCode}
  {config}
  {dark}
  {grid}
  {rough}
  dimmed={Boolean(error)}
  viewId="embed-view"
  containerId="embed-container"
  svgIdPrefix="embed-graph-"
  renderKey={viewportKey}
  triggerKey={trigger}
  onCodeChange={(nextCode) => {
    activeCode = nextCode;
  }}
  onPlaced={handlePlaced}
  onError={handleError} />

{#if error}
  <div
    data-testid={TID.embedRenderError}
    class="pointer-events-none absolute bottom-2 left-2 max-w-[80%] rounded-md border border-red-400 bg-red-50 px-3 py-1.5 font-mono text-xs text-red-700 dark:bg-red-950 dark:text-red-300">
    {error}
  </div>
{/if}
