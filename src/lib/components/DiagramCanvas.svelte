<script module lang="ts">
  let nextSvgId = 0;
  const nextGraphId = (prefix: string): string => `${prefix}${++nextSvgId}`;
</script>

<script lang="ts" generics="T = unknown">
  import FontAwesome, { mayContainFontAwesome } from '#lib/components/FontAwesome.svelte';
  import { renderAndPlaceDiagram, type PlacedDiagram } from '#lib/util/renderView.js';
  import type { MermaidConfig } from 'mermaid';

  // Store-free, props-driven diagram canvas shared by View.svelte and EmbedView.svelte.
  // Must never import editor state, localStorage, URL rewriting, or analytics so /embed
  // stays isolated.
  let {
    code,
    config,
    containerId = 'container',
    dark = false,
    dimmed = false,
    grid = true,
    onError,
    onPlaced,
    onRenderEnd,
    onRenderStart,
    onSettled,
    onSkipped,
    paused = false,
    renderKey,
    rough = false,
    svgIdPrefix = 'graph-',
    triggerKey,
    viewId = 'view'
  }: {
    code: string;
    config: MermaidConfig | string;
    containerId?: string;
    dark?: boolean;
    dimmed?: boolean;
    grid?: boolean;
    onError?: (error: unknown, renderTimeMs: number, trigger: T) => void;
    onPlaced?: (placed: PlacedDiagram, renderTimeMs: number, trigger: T) => void;
    onRenderEnd?: () => void;
    onRenderStart?: () => void;
    onSettled?: (trigger: T) => void;
    onSkipped?: (trigger: T) => void;
    paused?: boolean;
    renderKey?: unknown;
    rough?: boolean;
    svgIdPrefix?: string;
    triggerKey: T;
    viewId?: string;
  } = $props();

  let container: HTMLDivElement | undefined = $state();
  let view: HTMLDivElement | undefined = $state();
  let waitForFontAwesomeToLoad: FontAwesome['waitForFontAwesomeToLoad'] | undefined = $state();

  let hasRendered = false;
  let lastCode = '';
  let lastConfig: MermaidConfig | string = '';
  let lastRough = false;
  let lastRenderKey: unknown;

  // Serialize async renders to avoid DOM races; superseded queued renders are skipped (latest wins).
  let pendingRender = Promise.resolve();
  let renderSeq = 0;

  $effect(() => {
    const currentCode = code;
    const currentConfig = config;
    const currentRough = rough;
    const currentPaused = paused;
    const currentRenderKey = renderKey;
    const currentTrigger = triggerKey;
    const currentContainer = container;

    const seq = ++renderSeq;
    pendingRender = pendingRender
      .then(async () => {
        if (seq !== renderSeq) {
          return;
        }
        if (!currentContainer) {
          return;
        }
        if (currentPaused) {
          onSettled?.(currentTrigger);
          return;
        }
        if (
          hasRendered &&
          lastCode === currentCode &&
          lastConfig === currentConfig &&
          lastRough === currentRough &&
          lastRenderKey === currentRenderKey
        ) {
          onSkipped?.(currentTrigger);
          onSettled?.(currentTrigger);
          return;
        }

        const startTime = Date.now();
        let renderStarted = false;
        try {
          if (mayContainFontAwesome(currentCode)) {
            await waitForFontAwesomeToLoad?.();
          }
          if (seq !== renderSeq) {
            return;
          }
          const parsedConfig =
            typeof currentConfig === 'string'
              ? (JSON.parse(currentConfig) as MermaidConfig)
              : currentConfig;
          const scroll = view?.parentElement?.scrollTop;
          // Invalidate cached inputs before mutating the container so a partial
          // render failure (e.g. svg2roughjs throwing after innerHTML was replaced)
          // never causes reverting to the previously rendered input to be skipped.
          hasRendered = false;
          renderStarted = true;
          onRenderStart?.();
          const placed = await renderAndPlaceDiagram({
            code: currentCode,
            config: parsedConfig,
            container: currentContainer,
            rough: currentRough,
            viewId: nextGraphId(svgIdPrefix)
          });
          if (seq !== renderSeq) {
            return;
          }
          if (view?.parentElement && scroll) {
            view.parentElement.scrollTop = scroll;
          }
          onPlaced?.(placed, Date.now() - startTime, currentTrigger);
          hasRendered = true;
          lastCode = currentCode;
          lastConfig = currentConfig;
          lastRough = currentRough;
          lastRenderKey = currentRenderKey;
        } catch (error_) {
          hasRendered = false;
          if (seq === renderSeq) {
            onError?.(error_, Date.now() - startTime, currentTrigger);
          }
        } finally {
          if (renderStarted) {
            onRenderEnd?.();
          }
          if (seq === renderSeq) {
            onSettled?.(currentTrigger);
          }
        }
      })
      .catch(() => undefined);

    return () => {
      // Invalidate in-flight and queued renders on re-run or unmount.
      renderSeq++;
    };
  });
</script>

<FontAwesome bind:waitForFontAwesomeToLoad />

<div
  id={viewId}
  bind:this={view}
  class={[
    'h-full w-full',
    grid && (dark ? 'grid-bg-dark' : 'grid-bg-light'),
    dimmed && 'opacity-50'
  ]}>
  <div id={containerId} bind:this={container} class="h-full overflow-auto"></div>
</div>
