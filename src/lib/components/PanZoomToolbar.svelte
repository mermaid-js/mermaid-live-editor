<script lang="ts">
  import FloatingToolbar from '#lib/components/FloatingToolbar.svelte';
  import { TID } from '#lib/constants.js';
  import { Button } from '#lib/components/ui/button/index.js';
  import { Separator } from '#lib/components/ui/separator/index.js';
  import type { PanZoomState } from '#lib/util/panZoom.js';
  import { Toggle } from '#lib/components/ui/toggle/index.js';
  import type { Snippet } from 'svelte';
  import HighlightCursorIcon from '~icons/material-symbols/highlight-mouse-cursor-rounded';
  import ExpandIcon from '~icons/material-symbols/open-in-full-rounded';
  import ArrowsToCircleIcon from '~icons/material-symbols/screenshot-frame-2';
  import MagnifyingGlassPlusIcon from '~icons/material-symbols/zoom-in';
  import MagnifyingGlassMinusIcon from '~icons/material-symbols/zoom-out';

  let {
    /** Embeds: keep the zoom buttons visible in a narrow preview. */
    compact = false,
    exportMenu,
    isMobile = false,
    livePreviewHref,
    sourceLink = $bindable(),
    panZoomState
  }: {
    compact?: boolean;
    /** Export button for the editor. Omit for store-free embeds. */
    exportMenu?: Snippet;
    isMobile?: boolean;
    /** When set, shows a live preview link. Omit for store-free embeds. */
    livePreviewHref?: string;
    sourceLink?: boolean;
    panZoomState: PanZoomState;
  } = $props();

  const zoomClass = $derived(compact ? undefined : 'hidden @md:block');
</script>

<FloatingToolbar>
  {#if sourceLink !== undefined}
    <Toggle
      bind:pressed={sourceLink}
      variant="toolbar"
      size="sm"
      data-testid={TID.sourceLink}
      aria-label="Link diagram to source"
      title={isMobile
        ? 'Link diagram to source · Double-tap to jump'
        : 'Link diagram to source · Hover to highlight, click to jump'}>
      <HighlightCursorIcon />
    </Toggle>
    <Separator orientation="vertical" />
  {/if}
  <Button variant="ghost" size="icon" title="Reset view" onclick={() => panZoomState.reset()}>
    <ArrowsToCircleIcon />
  </Button>
  <Separator orientation="vertical" />
  <Button
    variant="ghost"
    size="icon"
    class={zoomClass}
    title="Zoom out"
    onclick={() => panZoomState.zoomOut()}>
    <MagnifyingGlassMinusIcon />
  </Button>
  <Button
    variant="ghost"
    size="icon"
    class={zoomClass}
    title="Zoom in"
    onclick={() => panZoomState.zoomIn()}>
    <MagnifyingGlassPlusIcon />
  </Button>
  {#if exportMenu || livePreviewHref}
    <Separator orientation="vertical" class={zoomClass} />
  {/if}
  {@render exportMenu?.()}
  {#if livePreviewHref}
    <Button
      variant="ghost"
      size="icon"
      data-testid={TID.livePreviewButton}
      title="Open Live Preview"
      href={livePreviewHref}
      target="_blank">
      <ExpandIcon />
    </Button>
  {/if}
</FloatingToolbar>
