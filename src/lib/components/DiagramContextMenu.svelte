<script lang="ts">
  import { menuHeadingClass } from '#lib/components/menuStyles.js';
  import { TID } from '#lib/constants.js';
  import { copyGroup, downloadGroup, runMenuItem, type MenuGroup } from '#lib/util/diagramMenu.js';
  import type { PanZoomState } from '#lib/util/panZoom.js';
  import { getSourceLink } from '#lib/util/sourceLink.svelte.js';
  import { logEvent } from '#lib/util/stats.js';
  import { copyToClipboard } from '#lib/util/util.js';
  import * as ContextMenu from '#lib/components/ui/context-menu/index.js';
  import type { Snippet } from 'svelte';
  import CodeIcon from '~icons/custom/code';
  import FindIcon from '~icons/material-symbols/manage-search-rounded';
  import CopyIcon from '~icons/material-symbols/content-copy-outline-rounded';
  import ResetIcon from '~icons/material-symbols/screenshot-frame-2';

  let { children, panZoomState }: { children: Snippet; panZoomState: PanZoomState } = $props();

  const link = getSourceLink();
  let navigating = false;
  const showSource = (find = false) => {
    if (!link.context) return;
    navigating = true;
    link.goTo(link.context, find);
  };

  const groups: MenuGroup[] = $derived([
    ...(link.context
      ? [
          {
            heading: 'Element',
            items: [
              {
                action: () => showSource(),
                event: 'goToSource',
                icon: CodeIcon,
                label: 'Go to source',
                testId: TID.contextMenuGoToSource
              },
              {
                action: () => showSource(true),
                event: 'findReferences',
                hidden: link.context.references.length < 2,
                icon: FindIcon,
                label: `Find references (${link.context.references.length})`,
                testId: TID.contextMenuFindReferences
              },
              {
                action: () => link.context && copyToClipboard(link.context.text),
                event: 'copySource',
                icon: CopyIcon,
                label: 'Copy source',
                success: 'Element source copied to clipboard',
                testId: TID.contextMenuCopySource
              }
            ]
          }
        ]
      : []),
    copyGroup(),
    downloadGroup(),
    {
      items: [
        {
          action: () => panZoomState.reset(),
          event: 'resetView',
          icon: ResetIcon,
          label: 'Reset View',
          testId: TID.contextMenuResetView
        }
      ]
    }
  ]);
</script>

<ContextMenu.Root
  onOpenChange={(open) => {
    if (open) logEvent('contextMenu', { action: 'open' });
  }}>
  <ContextMenu.Trigger
    onpointerdowncapture={(event) => {
      link.context = link.targetAt(event);
    }}
    oncontextmenucapture={(event) => {
      link.context = link.targetAt(event);
    }}
    class="h-full w-full"
    data-testid={TID.diagramContextMenuTrigger}>
    {@render children()}
  </ContextMenu.Trigger>
  <!-- A tall menu can open under the pointer. Releasing the right button must not activate an item. -->
  <ContextMenu.Content
    onpointerupcapture={(event) => {
      if (event.button !== 0) event.preventDefault();
    }}
    class="min-w-56"
    onCloseAutoFocus={(event) => {
      if (navigating) event.preventDefault();
      navigating = false;
    }}>
    {#each groups as group, index (index)}
      {#if index > 0}
        <ContextMenu.Separator />
      {/if}
      <ContextMenu.Group>
        {#if group.heading}
          <ContextMenu.GroupHeading class={menuHeadingClass}>
            {group.heading}
          </ContextMenu.GroupHeading>
        {/if}
        {#each group.items.filter((item) => !item.hidden) as item (item.label)}
          <ContextMenu.Item
            data-testid={item.testId}
            disabled={item.disabled}
            onSelect={() => runMenuItem(item, 'contextMenu')}>
            <item.icon />
            {item.label}
          </ContextMenu.Item>
        {/each}
      </ContextMenu.Group>
    {/each}
  </ContextMenu.Content>
</ContextMenu.Root>
