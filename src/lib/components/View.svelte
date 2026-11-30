<script lang="ts">
  import type { State, ValidatedState } from '#lib/types.js';
  import { recordRenderTime, shouldRefreshView } from '#lib/util/autoSync.js';
  import { PanZoomState, type NormalizedViewport } from '#lib/util/panZoom.js';
  import { renderAndPlaceDiagram } from '#lib/util/renderView.js';
  import {
    reportRenderTime,
    updateCodeStore,
    updatePanZoom,
    validatedState
  } from '#lib/util/state.svelte.js';
  import { saveStatistics } from '#lib/util/stats.js';
  import FontAwesome, { mayContainFontAwesome } from '#lib/components/FontAwesome.svelte';
  import uniqueID from 'lodash-es/uniqueId';
  import type { MermaidConfig } from 'mermaid';
  import { mode } from 'mode-watcher';
  import { onMount } from 'svelte';

  let {
    isLivePreview = false,
    normalizedViewport,
    panZoomState = new PanZoomState(),
    shouldShowGrid = true,
    updatePanZoomState = true
  }: {
    isLivePreview?: boolean;
    normalizedViewport?: NormalizedViewport;
    panZoomState?: PanZoomState;
    shouldShowGrid?: boolean;
    updatePanZoomState?: boolean;
  } = $props();
  let code = '';
  let config = '';
  let container: HTMLDivElement | undefined = $state();
  let rough: boolean;
  let view: HTMLDivElement | undefined = $state();
  let error = $state(false);
  let panZoom = true;
  let manualUpdate = true;
  let waitForFontAwesomeToLoad: FontAwesome['waitForFontAwesomeToLoad'] | undefined = $state();

  // Set up panZoom state observer to update the store when pan/zoom changes
  const setupPanZoomObserver = () => {
    panZoomState.onPanZoomChange = updatePanZoomState
      ? (pan, zoom) => {
          updatePanZoom(pan, zoom);
        }
      : undefined;
  };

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

  const handleStateChange = async (
    state: ValidatedState,
    liveViewport: NormalizedViewport | undefined,
    livePreview: boolean
  ) => {
    const startTime = Date.now();
    if (state.error !== undefined) {
      error = true;
      return;
    }
    error = false;
    let diagramType: string | undefined;
    try {
      if (container) {
        manualUpdate = true;
        // Do not render if there is no change in Code/Config/PanZoom
        if (
          code === state.code &&
          config === state.mermaid &&
          rough === state.rough &&
          panZoom === state.panZoom
        ) {
          if (livePreview && liveViewport) {
            panZoomState.restoreNormalizedViewport(liveViewport);
          }
          return;
        }

        if (!shouldRefreshView()) {
          return;
        }

        code = state.code;
        config = state.mermaid;
        rough = state.rough;
        panZoom = state.panZoom ?? true;

        if (mayContainFontAwesome(code)) {
          await waitForFontAwesomeToLoad?.();
        }

        const scroll = view?.parentElement?.scrollTop;
        const { diagramType: detectedDiagramType, graphDiv } = await renderAndPlaceDiagram({
          code,
          config: JSON.parse(state.mermaid) as MermaidConfig,
          container,
          rough: state.rough,
          viewId: uniqueID('graph-')
        });
        diagramType = detectedDiagramType;
        if (graphDiv && state.panZoom) {
          handlePanZoom(state, graphDiv, liveViewport, livePreview);
        }
        if (view?.parentElement && scroll) {
          view.parentElement.scrollTop = scroll;
        }
        error = false;
      } else if (manualUpdate) {
        manualUpdate = false;
      }
    } catch (error_) {
      console.error('view fail', error_);
      error = true;
    }
    const renderTime = Date.now() - startTime;
    reportRenderTime(renderTime);
    saveStatistics({ code, diagramType, isRough: state.rough, renderTime });
    recordRenderTime(renderTime, () => {
      updateCodeStore({ updateDiagram: true });
    });
  };

  onMount(() => {
    setupPanZoomObserver();
    return () => {
      panZoomState.onPanZoomChange = undefined;
    };
  });

  // Queue state changes to avoid race condition
  let pendingStateChange = Promise.resolve();
  $effect(() => {
    const state = validatedState.current;
    const liveViewport = normalizedViewport;
    const livePreview = isLivePreview;
    pendingStateChange = pendingStateChange.then(() =>
      handleStateChange(state, liveViewport, livePreview).catch(() => undefined)
    );
  });
</script>

<FontAwesome bind:waitForFontAwesomeToLoad />

<div
  id="view"
  bind:this={view}
  class={['h-full w-full', shouldShowGrid && `grid-bg-${mode.current}`, error && 'opacity-50']}>
  <div id="container" bind:this={container} class="h-full overflow-auto"></div>
</div>

<style>
  .grid-bg-light {
    background-size: 30px 30px;
    background-image: radial-gradient(circle, #e4e4e48c 2px, #0000 2px);
  }

  .grid-bg-dark {
    background-size: 30px 30px;
    background-image: radial-gradient(circle, #46464646 2px, #0000 2px);
  }
</style>
