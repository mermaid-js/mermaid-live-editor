<script lang="ts">
  import { describeDiagram } from '#lib/util/diagramTypes.js';
  import { validatedState } from '#lib/util/state.svelte.js';
  import * as Tooltip from '#lib/components/ui/tooltip/index.js';
  import type { ComponentProps, Snippet } from 'svelte';
  import ExternalLinkIcon from '~icons/material-symbols/open-in-new-rounded';

  let {
    children,
    domain,
    shouldCheckDiagramType = true,
    side = 'bottom',
    labelPrefix = 'Opens your diagram in',
    isVisible = true,
    sharesData = true
  }: {
    children: Snippet;
    domain: string;
    shouldCheckDiagramType?: boolean;
    side?: ComponentProps<typeof Tooltip.Content>['side'];
    labelPrefix?: string;
    isVisible?: boolean;
    sharesData?: boolean;
  } = $props();

  const horizontal = $derived(side === 'left' || side === 'right');
  let shouldDisableComponent = $derived(
    shouldCheckDiagramType &&
      describeDiagram(validatedState.current.diagramType)?.externalServices === false
  );
</script>

{#if isVisible}
  <Tooltip.Provider>
    <Tooltip.Root delayDuration={100} ignoreNonKeyboardFocus={false}>
      <Tooltip.Trigger>
        {#snippet child({ props })}
          <div
            {...{ ...props, tabindex: undefined, type: undefined }}
            onfocusin={(event) => {
              if (event.target instanceof HTMLElement && event.target.matches(':focus-visible')) {
                (props.onfocus as ((event: FocusEvent) => void) | undefined)?.(event);
              }
            }}
            onfocusout={(event) => {
              if (
                !(event.relatedTarget instanceof Node) ||
                !event.currentTarget.contains(event.relatedTarget)
              ) {
                (props.onblur as ((event: FocusEvent) => void) | undefined)?.(event);
              }
            }}
            class={[shouldDisableComponent && 'pointer-events-none cursor-not-allowed grayscale']}>
            {@render children()}
          </div>
        {/snippet}
      </Tooltip.Trigger>
      <Tooltip.Content
        {side}
        sideOffset={horizontal ? 12 : 4}
        collisionPadding={horizontal ? 4 : 0}
        class={[
          'bg-secondary shadow-xl',
          horizontal &&
            'max-w-(--bits-tooltip-content-available-width) wrap-anywhere max-[380px]:px-1 max-[340px]:text-[11px]'
        ]}>
        <div
          class="flex cursor-help items-center gap-2"
          title={sharesData
            ? 'Your diagram will be sent to the external service'
            : 'Your diagram is not shared'}>
          {#if shouldDisableComponent}
            <div class="text-muted-foreground">
              This diagram type is not supported in {domain}
            </div>
          {:else}
            <ExternalLinkIcon class={horizontal ? 'shrink-0 max-[380px]:hidden' : undefined} />
            <span>{labelPrefix} <span class="text-accent">{domain}</span></span>
          {/if}
        </div>
      </Tooltip.Content>
    </Tooltip.Root>
  </Tooltip.Provider>
{/if}
