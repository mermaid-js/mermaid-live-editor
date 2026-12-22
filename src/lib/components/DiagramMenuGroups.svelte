<script lang="ts">
  // The menu parts are the same for right-click and dropdown menus.
  import * as Menu from '#lib/components/ui/context-menu/index.js';
  import type { MenuGroup, MenuItem } from '#lib/util/diagramMenu.js';
  import { notify } from '#lib/util/notify.js';
  import { logEvent } from '#lib/util/stats.js';

  let { groups, source }: { groups: MenuGroup[]; source: 'contextMenu' | 'exportMenu' } = $props();

  const run = (item: MenuItem) => async () => {
    try {
      await item.action();
      logEvent(source, { action: item.event });
      if (item.success) notify(item.success);
    } catch (error) {
      console.error(error);
      notify('Something went wrong');
    }
  };
</script>

{#each groups as group, index (index)}
  {#if index > 0}
    <Menu.Separator />
  {/if}
  <Menu.Group>
    {#if group.heading}
      <Menu.GroupHeading class="text-xs text-muted-foreground">
        {group.heading}
      </Menu.GroupHeading>
    {/if}
    {#each group.items.filter((item) => !item.hidden) as item (item.label)}
      <Menu.Item data-testid={item.testId} disabled={item.disabled} onSelect={run(item)}>
        <item.icon />
        {item.label}
      </Menu.Item>
    {/each}
  </Menu.Group>
{/each}
