<script lang="ts">
  import * as Menu from '#lib/components/ui/context-menu/index.js';
  import { menuHeadingClass } from '#lib/components/ui/menuStyles.js';
  import { runMenuItem, type MenuGroup } from '#lib/util/diagramMenu.js';

  let { groups }: { groups: MenuGroup[] } = $props();
</script>

{#each groups as group, index (index)}
  {#if index > 0}
    <Menu.Separator />
  {/if}
  <Menu.Group>
    {#if group.heading}
      <Menu.GroupHeading class={menuHeadingClass}>
        {group.heading}
      </Menu.GroupHeading>
    {/if}
    {#each group.items.filter((item) => !item.hidden) as item (item.label)}
      <Menu.Item
        data-testid={item.testId}
        disabled={item.disabled}
        onSelect={() => runMenuItem(item, 'contextMenu')}>
        <item.icon />
        {item.label}
      </Menu.Item>
    {/each}
  </Menu.Group>
{/each}
