<script lang="ts">
  import ExternalLinkWrapper from '#lib/components/ExternalLinkWrapper.svelte';
  import { buttonVariants } from '#lib/components/ui/button/index.js';
  import { Input } from '#lib/components/ui/input/index.js';
  import * as Popover from '#lib/components/ui/popover/index.js';
  import {
    menuHeadingClass,
    menuHighlightClass,
    menuItemClass,
    menuPopoverClass,
    menuSeparatorClass,
    popoverItemClass as itemClass
  } from '#lib/components/menuStyles.js';
  import { cn } from '#lib/utils.js';
  import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
  import { TID } from '#lib/constants.js';
  import { describeDiagram } from '#lib/util/diagramTypes.js';
  import {
    copyGroup,
    downloadGroup,
    isInvalidImageSize,
    runMenuItem,
    type MenuItem
  } from '#lib/util/diagramMenu.js';
  import type { ImageSizeMode } from '#lib/util/export.js';
  import { urls, validatedState } from '#lib/util/state.svelte.js';
  import { logEvent } from '#lib/util/stats.js';
  import { getDomain } from '#lib/util/util.js';
  import Chevron from '~icons/material-symbols/chevron-right-rounded';
  import DownloadIcon from '~icons/material-symbols/download';
  import ExternalLinkIcon from '~icons/material-symbols/open-in-new-rounded';
  import Settings from '~icons/material-symbols/tune-rounded';

  let open = $state(false);
  let mode: ImageSizeMode = $state('auto');
  let size = $state(1080);
  const imageSize = $derived({ mode, size });
  const invalidSize = $derived(isInvalidImageSize(imageSize));
  const downloads = $derived(downloadGroup(imageSize));
  const copies = $derived(copyGroup(imageSize));
  const supportsExternal = $derived(
    describeDiagram(validatedState.current.diagramType)?.externalServices !== false
  );
  const formats = $derived([
    { label: 'PNG', url: urls.current.png },
    { label: 'SVG', url: urls.current.svg }
  ]);
  const downloadClass = cn(itemClass, 'justify-center gap-1 rounded-none px-1');

  const run = async (item: MenuItem) => {
    const pngSizeMode = mode;
    if (!(await runMenuItem(item, 'exportMenu'))) return;
    open = false;

    // Keep the original Actions events for comparing usage across the redesign.
    switch (item.event) {
      case 'downloadPNG':
        logEvent('download', { pngSizeMode, type: 'png' });
        break;
      case 'downloadSVG':
        logEvent('download', { type: 'svg' });
        break;
      case 'downloadMMD':
        logEvent('download', { type: 'mmd' });
        break;
      case 'copyImage':
        logEvent('copyClipboard', { pngSizeMode });
        break;
    }
  };
</script>

{#snippet actionButton(item: MenuItem, buttonClass: string)}
  <button
    type="button"
    class={buttonClass}
    disabled={item.disabled}
    data-testid={item.testId}
    onclick={() => run(item)}>
    <item.icon />
    {item.label}
  </button>
{/snippet}

<Popover.Root
  bind:open
  onOpenChange={(value) => {
    if (value) logEvent('exportMenu', { action: 'open' });
  }}>
  <Popover.Trigger
    aria-label="Export"
    data-testid={TID.exportMenuTrigger}
    class={buttonVariants({
      variant: 'ghost',
      size: 'sm',
      class:
        'gap-1.5 px-2 hover:bg-muted data-[state=open]:bg-muted data-[state=open]:text-primary-foreground sm:px-2.5 [&_svg]:size-4'
    })}>
    <DownloadIcon /> <span class="hidden sm:inline">Export</span>
    <Chevron
      aria-hidden="true"
      class={cn('-mx-1 hidden sm:block', open ? '-rotate-90' : 'rotate-90')} />
  </Popover.Trigger>
  <Popover.Content align="end" sideOffset={8} collisionPadding={8} class={menuPopoverClass}>
    <h3 class={menuHeadingClass}>{downloads.heading}</h3>
    <div
      role="group"
      aria-label={downloads.heading}
      class="mb-1 grid grid-cols-3 divide-x divide-input overflow-hidden rounded-md border border-input">
      {#each downloads.items as item (item.event)}
        {@render actionButton(item, downloadClass)}
      {/each}
    </div>
    <details class="group">
      <summary class={cn(itemClass, 'group/size list-none [&::-webkit-details-marker]:hidden')}>
        <Settings /> PNG size
        <span
          class="ml-auto flex items-center gap-1 text-xs text-muted-foreground group-hover/size:text-accent-foreground group-focus-visible/size:text-accent-foreground">
          {mode === 'auto' ? 'Auto' : mode === 'width' ? 'Width' : 'Height'}
          {#if mode !== 'auto' && !invalidSize}{size}px{/if}
          <Chevron class="size-3.5 group-open:rotate-90" />
        </span>
      </summary>
      <div class="flex flex-col gap-2 px-1 py-2">
        <ToggleGroup.Root
          type="single"
          size="sm"
          variant="outline"
          bind:value={mode}
          onValueChange={(value) => {
            if (!value) mode = 'auto';
          }}>
          <ToggleGroup.Item class="flex-1" value="auto">Auto</ToggleGroup.Item>
          <ToggleGroup.Item class="flex-1" value="width">Width</ToggleGroup.Item>
          <ToggleGroup.Item class="flex-1" value="height">Height</ToggleGroup.Item>
        </ToggleGroup.Root>
        {#if mode !== 'auto'}
          <label class="flex items-center gap-2 text-sm">
            <Input
              type="number"
              required
              min="3"
              max="10000"
              aria-label="PNG {mode} in pixels"
              aria-invalid={invalidSize}
              bind:value={size} /> px
          </label>
          {#if invalidSize}
            <p class="text-xs text-destructive">Enter a whole number from 3 to 10,000.</p>
          {/if}
        {/if}
      </div>
    </details>
    <div class={menuSeparatorClass}></div>
    <h3 class={menuHeadingClass}>{copies.heading}</h3>
    {#each copies.items as item (item.event)}
      {#if !item.hidden && item.event !== 'copyLink'}
        {#if item.event === 'copyMarkdown'}
          <ExternalLinkWrapper
            side="left"
            labelPrefix="Thumbnail generated by"
            domain={getDomain(urls.current.png)}>
            {@render actionButton(item, itemClass)}
          </ExternalLinkWrapper>
        {:else}
          {@render actionButton(item, itemClass)}
        {/if}
      {/if}
    {/each}
    {#if urls.current.png || urls.current.kroki}
      <div class={menuSeparatorClass}></div>
      <h3 class={menuHeadingClass}>Open in</h3>
      {#if urls.current.png}
        {@const domain = getDomain(urls.current.png)}
        <ExternalLinkWrapper {domain} side="left">
          <div class={cn(menuItemClass, 'py-0.5')}>
            <ExternalLinkIcon />
            <span class="truncate">{domain}</span>
            <div class="ml-auto flex shrink-0 divide-x rounded-sm border border-input">
              {#each formats as format (format.label)}
                <a
                  class={cn(
                    menuHighlightClass,
                    'inline-flex h-7 items-center px-1.5 text-xs font-medium outline-hidden first:rounded-l-sm last:rounded-r-sm aria-disabled:opacity-50'
                  )}
                  aria-label="Open {format.label} in {domain}"
                  href={supportsExternal ? format.url : undefined}
                  aria-disabled={!supportsExternal || undefined}
                  rel="noreferrer noopener"
                  target="_blank"
                  onclick={supportsExternal ? () => (open = false) : undefined}>
                  {format.label}
                </a>
              {/each}
            </div>
          </div>
        </ExternalLinkWrapper>
      {/if}
      {#if urls.current.kroki}
        {@const domain = getDomain(urls.current.kroki)}
        <ExternalLinkWrapper {domain} side="left">
          <a
            class={itemClass}
            href={supportsExternal ? urls.current.kroki : undefined}
            aria-disabled={!supportsExternal || undefined}
            rel="noreferrer noopener"
            target="_blank"
            onclick={supportsExternal ? () => (open = false) : undefined}>
            <ExternalLinkIcon /><span class="truncate">{domain}</span>
          </a>
        </ExternalLinkWrapper>
      {/if}
    {/if}
  </Popover.Content>
</Popover.Root>
