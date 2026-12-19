<script lang="ts">
  import DiagramCanvas from '#lib/components/DiagramCanvas.svelte';
  import type { State, ValidatedState } from '#lib/types.js';
  import { PanZoomState, type NormalizedViewport } from '#lib/util/panZoom.js';
  import type { PlacedDiagram } from '#lib/util/renderView.js';
  import {
    markRenderEnded,
    markRenderSettled,
    markRenderStarted,
    reportRenderTime,
    updateCode,
    updateCodeStore,
    validatedState
  } from '#lib/util/state.svelte.js';
  import { saveStatistics } from '#lib/util/stats.js';
  import { mode } from 'mode-watcher';
  import { onMount } from 'svelte';

  interface RenderTrigger {
    livePreview: boolean;
    liveViewport?: NormalizedViewport;
    state: ValidatedState;
    version: number;
  }

  let {
    isLivePreview = false,
    normalizedViewport,
    onDiagram,
    panZoomState = new PanZoomState(),
    shouldShowGrid = true,
    updatePanZoomState = true
  }: {
    isLivePreview?: boolean;
    normalizedViewport?: NormalizedViewport;
    onDiagram?: (code: string, svg?: SVGSVGElement) => void;
    panZoomState?: PanZoomState;
    shouldShowGrid?: boolean;
    updatePanZoomState?: boolean;
  } = $props();

  let renderError = $state(false);
  const currentState = $derived(validatedState.current);
  const hasParseError = $derived(currentState.error !== undefined);
  const trigger = $derived<RenderTrigger>({
    livePreview: isLivePreview,
    liveViewport: normalizedViewport,
    state: currentState,
    version: validatedState.version
  });

  const handlePanZoom = (
    state: State,
    graphDiv: SVGSVGElement,
    liveViewport: NormalizedViewport | undefined,
    livePreview: boolean
  ) => {
    try {
      panZoomState.updateElement(graphDiv, livePreview ? {} : state);
      if (livePreview && liveViewport) {
        panZoomState.restoreNormalizedViewport(liveViewport);
      }
    } catch (error) {
      console.error('PanZoom error:', error);
    }
  };

  const handlePlaced = (
    { diagramType, graphDiv }: PlacedDiagram,
    renderTime: number,
    { livePreview, liveViewport, state }: RenderTrigger
  ) => {
    if (graphDiv && state.panZoom) {
      handlePanZoom(state, graphDiv, liveViewport, livePreview);
    }
    onDiagram?.(state.code, graphDiv);
    renderError = false;
    reportRenderTime(renderTime);
    saveStatistics({ code: state.code, diagramType, isRough: state.rough, renderTime });
  };

  const handleSkipped = ({ livePreview, liveViewport }: RenderTrigger) => {
    renderError = false;
    if (livePreview && liveViewport) {
      panZoomState.restoreNormalizedViewport(liveViewport);
    }
  };

  const handleError = (error_: unknown, renderTime: number, { state }: RenderTrigger) => {
    console.error('view fail', error_);
    onDiagram?.(state.code);
    renderError = true;
    reportRenderTime(renderTime);
    saveStatistics({ code: state.code, diagramType: undefined, isRough: state.rough, renderTime });
  };

  const handleSettled = ({ version }: RenderTrigger) => {
    markRenderSettled(version);
  };

  onMount(() => {
    panZoomState.onPanZoomChange = updatePanZoomState
      ? (pan, zoom) => {
          updateCodeStore({ pan, zoom });
        }
      : undefined;
    return () => {
      panZoomState.onPanZoomChange = undefined;
    };
  });
</script>

<DiagramCanvas
  code={currentState.code}
  config={currentState.mermaid}
  rough={currentState.rough}
  dark={mode.current === 'dark'}
  grid={shouldShowGrid}
  dimmed={hasParseError || renderError}
  paused={hasParseError}
  renderKey={currentState.panZoom ?? true}
  triggerKey={trigger}
  onPlaced={handlePlaced}
  onCodeChange={isLivePreview ? undefined : (nextCode) => updateCode(nextCode)}
  onRenderStart={markRenderStarted}
  onRenderEnd={markRenderEnded}
  onSkipped={handleSkipped}
  onError={handleError}
  onSettled={handleSettled} />
