<script lang="ts">
  import DiagramMenuGroups from '#lib/components/DiagramMenuGroups.svelte';
  import { buttonVariants } from '#lib/components/ui/button/index.js';
  import { TID } from '#lib/constants.js';
  import { copyGroup, downloadGroup } from '#lib/util/diagramMenu.js';
  import { logEvent } from '#lib/util/stats.js';
  import { DropdownMenu } from 'bits-ui';
  import DownloadIcon from '~icons/material-symbols/download';

  const groups = $derived([downloadGroup(), copyGroup()]);
</script>

<DropdownMenu.Root
  onOpenChange={(open) => {
    if (open) logEvent('exportMenu', { action: 'open' });
  }}>
  <DropdownMenu.Trigger
    class={[
      buttonVariants({ size: 'icon', variant: 'ghost' }),
      'data-[state=open]:bg-primary data-[state=open]:text-primary-foreground'
    ]}
    title="Export"
    data-testid={TID.exportMenuTrigger}>
    <DownloadIcon />
  </DropdownMenu.Trigger>
  <DropdownMenu.Portal>
    <DropdownMenu.Content
      align="end"
      sideOffset={12}
      class="z-50 max-h-(--bits-dropdown-menu-content-available-height) min-w-56 overflow-x-hidden overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md outline-none">
      <DiagramMenuGroups {groups} source="exportMenu" />
    </DropdownMenu.Content>
  </DropdownMenu.Portal>
</DropdownMenu.Root>
