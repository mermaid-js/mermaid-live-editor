<script lang="ts">
  import Card from '#lib/components/Card/Card.svelte';
  import DiagramContextMenu from '#lib/components/DiagramContextMenu.svelte';
  import DiagramDocButton from '#lib/components/DiagramDocumentationButton.svelte';
  import Editor from '#lib/components/Editor.svelte';
  import EnhancedEditsButton from '#lib/components/EnhancedEditsButton.svelte';
  import ExportMenu from '#lib/components/ExportMenu.svelte';
  import History from '#lib/components/History/History.svelte';
  import { startAutoSave } from '#lib/components/History/historyState.svelte.js';
  import McWrapper from '#lib/components/McWrapper.svelte';
  import MermaidChartIcon from '#lib/components/MermaidChartIcon.svelte';
  import EditorChooserModal from '#lib/components/migration/EditorChooserModal.svelte';
  import Navbar from '#lib/components/Navbar.svelte';
  import PanZoomToolbar from '#lib/components/PanZoomToolbar.svelte';
  import Preset from '#lib/components/Preset.svelte';
  import Share from '#lib/components/Share.svelte';
  import SyncRoughToolbar from '#lib/components/SyncRoughToolbar.svelte';
  import V13Callout from '#lib/components/V13Callout.svelte';
  import V13Peek from '#lib/components/V13Peek.svelte';
  import { Button } from '#lib/components/ui/button/index.js';
  import { Separator } from '#lib/components/ui/separator/index.js';
  import * as Resizable from '#lib/components/ui/resizable/index.js';
  import { Toggle } from '#lib/components/ui/toggle/index.js';
  import VersionSecurityToolbar from '#lib/components/VersionSecurityToolbar.svelte';
  import View from '#lib/components/View.svelte';
  import type { EditorMode, Tab } from '#lib/types.js';
  import {
    addLivePreviewSession,
    createLivePreviewPublisher,
    type LivePreviewPublisher
  } from '#lib/util/livePreview.js';
  import { shouldShowEditorChooser } from '#lib/util/migration/domainMigration.js';
  import { SourceLink, setSourceLink } from '#lib/util/sourceLink.svelte.js';
  import { PanZoomState, type NormalizedViewport } from '#lib/util/panZoom.js';
  import { env } from '#lib/util/env.js';
  import { isMermaidCode } from '#lib/util/mermaid.js';
  import { validatedState, updateCode, updateCodeStore, urls } from '#lib/util/state.svelte.js';
  import { v13 } from '#lib/util/v13.svelte.js';
  import { logEvent, logMermaidChartClick } from '#lib/util/stats.js';
  import { getContactSalesUrl, initHandler } from '#lib/util/util.js';
  import { DropdownMenu as Menu } from 'bits-ui';
  import { onMount } from 'svelte';
  import CodeIcon from '~icons/custom/code';
  import EditIcon from '~icons/material-symbols/edit-outline-rounded';
  import HistoryIcon from '~icons/material-symbols/history';
  import GearIcon from '~icons/material-symbols/settings-outline-rounded';
  import ViewIcon from '~icons/material-symbols/visibility-outline-rounded';

  const panZoomState = new PanZoomState();
  let livePreviewPublisher = $state.raw<LivePreviewPublisher>();
  const livePreviewHref = $derived(
    livePreviewPublisher
      ? addLivePreviewSession(urls.current.view, livePreviewPublisher.sessionId)
      : urls.current.view
  );

  // pzoom isn't reactive, so mirror the viewport into state for the publish effect.
  let viewport = $state.raw<NormalizedViewport>();
  panZoomState.onViewportChange = () => {
    viewport = panZoomState.getNormalizedViewport();
  };

  onMount(() => {
    const publisher = createLivePreviewPublisher();
    livePreviewPublisher = publisher;
    return () => publisher?.close();
  });

  $effect(() => {
    livePreviewPublisher?.publish(validatedState.current.serialized, viewport);
  });

  const tabSelectHandler = (tab: Tab) => {
    const editorMode: EditorMode = tab.id === 'code' ? 'code' : 'config';
    updateCodeStore({ editorMode });
  };

  const editorTabs: Tab[] = [
    {
      icon: CodeIcon,
      id: 'code',
      title: 'Code'
    },
    {
      icon: GearIcon,
      id: 'config',
      title: 'Config'
    }
  ];

  let width = $state(0);
  let isMobile = $derived(width < 640);
  let isViewMode = $state(true);
  const sourceLink = setSourceLink(
    new SourceLink(
      () => {
        isViewMode = false;
      },
      () => isMobile
    )
  );
  let showEditorChooser = $state(false);

  onMount(async () => {
    showEditorChooser = shouldShowEditorChooser();
    await initHandler();
    window.addEventListener('appinstalled', () => {
      logEvent('pwaInstalled', { isMobile });
    });
  });

  // Record the Timeline for the whole session, not just while the panel is open.
  onMount(() => startAutoSave());

  let isHistoryOpen = $state(false);

  // Pasting mermaid code outside a text field (e.g. onto the diagram) replaces the diagram.
  const pasteDiagram = (event: ClipboardEvent) => {
    if (
      !(event.target instanceof Element) ||
      event.target.closest('input, textarea, [contenteditable]')
    ) {
      return;
    }
    const text = event.clipboardData?.getData('text/plain') ?? '';
    if (text.trim() && isMermaidCode(text)) {
      updateCode(text, { resetPanZoom: true });
    }
  };

  let editorPane: Resizable.Pane | undefined;
  $effect(() => {
    if (isMobile) {
      editorPane?.resize(50);
    }
  });
</script>

<svelte:document onpaste={pasteDiagram} />

<div class="flex h-full flex-col overflow-hidden">
  {#snippet chartLink(label: string, href: string, action: 'contactSales' | 'saveDiagram')}
    {@const isSave = action === 'saveDiagram'}
    {@const variant = isSave ? 'accent' : 'default'}
    <McWrapper
      labelPrefix={isSave ? undefined : 'Opens'}
      sharesData={isSave}
      shouldCheckDiagramType={isSave}>
      {#if isMobile}
        <Menu.Item onSelect={() => logMermaidChartClick(action)}>
          {#snippet child({ props })}
            <Button {...props} {variant} size="sm" {href} target="_blank">
              <MermaidChartIcon />
              {label}
            </Button>
          {/snippet}
        </Menu.Item>
      {:else}
        <Button
          {variant}
          size="sm"
          {href}
          target="_blank"
          onclick={() => logMermaidChartClick(action)}>
          <MermaidChartIcon />
          {label}
        </Button>
      {/if}
    </McWrapper>
  {/snippet}

  {#snippet chartLinks()}
    {@render chartLink('Contact sales', getContactSalesUrl(), 'contactSales')}
    {@render chartLink(
      'Save diagram',
      urls.current.mermaidChart({ medium: 'save_diagram' }).save,
      'saveDiagram'
    )}
  {/snippet}

  {#snippet mobileMenu()}
    {#if env.isEnabledMermaidChartLinks}
      <div class="flex flex-wrap items-center justify-center gap-2 p-1">
        {@render chartLinks()}
      </div>
    {/if}
  {/snippet}

  <Navbar mobileMenu={isMobile ? mobileMenu : undefined}>
    {#if isMobile}
      <div class="flex rounded-lg bg-muted p-0.5">
        {#each ['Edit', 'View'] as mode (mode)}
          {@const Icon = mode === 'View' ? ViewIcon : EditIcon}
          <button
            type="button"
            aria-pressed={isViewMode === (mode === 'View')}
            class="flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-muted-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm"
            onclick={() => {
              const next = mode === 'View';
              if (isViewMode === next) return;
              isViewMode = next;
              logEvent('mobileViewToggle');
            }}>
            <Icon class="size-4" aria-hidden="true" />
            {mode}
          </button>
        {/each}
      </div>
    {:else}
      <Toggle
        bind:pressed={isHistoryOpen}
        size="sm"
        class="[&_svg]:size-5"
        title="History"
        aria-label="History">
        <HistoryIcon />
      </Toggle>
    {/if}
    <div class="flex items-center gap-1 justify-self-end sm:gap-2">
      <Share />
      <ExportMenu />
    </div>
    {#if !isMobile && env.isEnabledMermaidChartLinks}
      <Separator orientation="vertical" />
      {@render chartLinks()}
    {/if}
  </Navbar>

  <div class="flex flex-1 flex-col overflow-hidden" bind:clientWidth={width}>
    <div
      class={[
        'size-full',
        isMobile && ['w-[200%] duration-300', isViewMode && '-translate-x-1/2']
      ]}>
      <Resizable.PaneGroup
        direction="horizontal"
        autoSaveId="liveEditor"
        class="gap-4 p-2 pt-0 sm:gap-0 sm:p-6 sm:pt-0">
        <Resizable.Pane bind:this={editorPane} defaultSize={30} minSize={15}>
          <div class="flex h-full flex-col gap-4 sm:gap-6">
            <Card
              onselect={tabSelectHandler}
              isOpen
              tabs={editorTabs}
              activeTabID={validatedState.current.editorMode}
              isClosable={false}>
              {#snippet actions()}
                <DiagramDocButton />
              {/snippet}
              <Editor {isMobile} />
            </Card>

            <div class="shrink-0">
              <Preset />
            </div>
          </div>
        </Resizable.Pane>
        <Resizable.Handle class="mr-1 hidden opacity-0 sm:block" />
        <Resizable.Pane
          minSize={15}
          class="@container relative flex h-full flex-1 flex-col overflow-hidden">
          <DiagramContextMenu {panZoomState}>
            <View
              onDiagram={(code, svg) => {
                sourceLink.diagram = svg ? { code, svg } : undefined;
              }}
              {panZoomState}
              shouldShowGrid={validatedState.current.grid} />
          </DiagramContextMenu>
          <div class="absolute top-0 left-5 hidden md:block"><EnhancedEditsButton /></div>
          <div class="absolute top-0 right-0">
            <PanZoomToolbar
              bind:sourceLink={sourceLink.enabled.value}
              {isMobile}
              {panZoomState}
              {livePreviewHref} />
          </div>
          <div class="absolute right-0 bottom-0">
            {#if v13.variant === 'peek'}
              <!-- Perches on top of the toolbar, stem just touching its edge. -->
              <div class="pointer-events-none absolute right-3 bottom-[calc(100%-13px)]">
                <V13Peek />
              </div>
            {/if}
            <div class="relative"><VersionSecurityToolbar showV13={v13.variant === 'chip'} /></div>
          </div>
          <div class="absolute bottom-0 left-0 sm:left-5"><SyncRoughToolbar /></div>
          {#if v13.variant === 'pill'}
            <!-- Only where the pill fits between the bottom toolbars. -->
            <div class="@container pointer-events-none absolute inset-x-0 bottom-0 h-12">
              <div class="hidden h-full items-center justify-center @[56rem]:flex">
                <V13Callout />
              </div>
            </div>
          {/if}
        </Resizable.Pane>
        {#if isHistoryOpen}
          <Resizable.Handle class="ml-1 hidden opacity-0 sm:block" />
          <Resizable.Pane minSize={15} defaultSize={30} class="hidden h-full grow flex-col sm:flex">
            <History />
          </Resizable.Pane>
        {/if}
      </Resizable.PaneGroup>
    </div>
  </div>
</div>

<EditorChooserModal bind:open={showEditorChooser} />
