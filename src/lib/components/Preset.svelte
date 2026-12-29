<script lang="ts">
  import { menuPopoverClass, popoverItemClass } from '#lib/components/menuStyles.js';
  import * as Popover from '#lib/components/ui/popover/index.js';
  import { getSampleDiagrams, prefetchDiagram, type SampleExample } from '#lib/util/mermaid.js';
  import { sampleTypes } from '#lib/util/sampleTypes.js';
  import { updateCode, validatedState } from '#lib/util/state.svelte.js';
  import { logEvent } from '#lib/util/stats.js';
  import { cn } from '#lib/utils.js';
  import ChevronDown from '~icons/material-symbols/keyboard-arrow-down-rounded';

  const samples = getSampleDiagrams();

  const loadSampleDiagram = (diagramType: string, example: SampleExample): void => {
    updateCode(example.code, { resetPanZoom: true });
    logEvent('loadSampleDiagram', { diagramType, exampleTitle: example.title });
  };

  const mainDiagrams = [
    'Flowchart',
    'Class',
    'Sequence',
    'Entity Relationship',
    'State',
    'Mindmap'
  ];

  const diagramOrder = [
    ...mainDiagrams,
    ...Object.keys(samples)
      .filter((key) => !mainDiagrams.includes(key))
      .sort()
  ];

  const isLoaded = (example: SampleExample) => example.code === validatedState.current.code;

  let openSample = $state<string>();

  const setOpen = (sample: string, open: boolean) => {
    if (!open) {
      if (openSample === sample) {
        openSample = undefined;
      }
      return;
    }
    // Reopening the menu keeps the example that is already loaded.
    if (!samples[sample].some(isLoaded)) {
      loadSampleDiagram(sample, samples[sample][0]);
    }
    openSample = samples[sample].length > 1 ? sample : undefined;
  };

  let expanded = $state(true);
</script>

{#snippet tile(sample: string, props: Record<string, unknown>)}
  {@const examples = samples[sample]}
  <button
    type="button"
    class="group flex min-h-[4.75rem] min-w-0 flex-col items-center justify-center gap-1 px-1 py-1.5 text-xs leading-tight shadow-[0_0_0_1px_var(--border)] transition-colors outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
    onpointerenter={() => void prefetchDiagram(examples[0].code)}
    onfocus={() => void prefetchDiagram(examples[0].code)}
    {...props}>
    <svg
      viewBox="0 0 32 24"
      class="h-6 w-8 shrink-0 text-muted-foreground transition-colors group-hover:text-accent"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true">
      <path d={sampleTypes[sample]?.glyph ?? sampleTypes.Block.glyph} />
    </svg>
    <span class="min-w-0 text-balance wrap-anywhere">{sample}</span>
  </button>
{/snippet}

<section
  aria-label="Sample Diagrams"
  class="@container overflow-hidden rounded-2xl border-2 border-muted">
  <button
    type="button"
    class="flex h-11 w-full items-center gap-1.5 bg-muted px-2 text-sm font-medium @[21rem]:text-base"
    aria-expanded={expanded}
    onclick={() => (expanded = !expanded)}>
    <ChevronDown class={cn('size-4 shrink-0 transition-transform', !expanded && '-rotate-90')} />
    <span class="truncate">Sample Diagrams</span>
  </button>
  {#if expanded}
    <div
      class="grid h-[min(14.5rem,32dvh)] grid-cols-[repeat(auto-fill,minmax(min(100%,5.5rem),1fr))] content-start gap-px overflow-y-auto overscroll-contain">
      {#each diagramOrder as sample (sample)}
        {#if samples[sample].length > 1}
          <Popover.Root bind:open={() => openSample === sample, (open) => setOpen(sample, open)}>
            <Popover.Trigger>
              {#snippet child({ props })}
                {@render tile(sample, props)}
              {/snippet}
            </Popover.Trigger>
            <Popover.Content collisionPadding={8} class={cn(menuPopoverClass, 'w-72')}>
              {#each samples[sample] as example (example.title)}
                <Popover.Close
                  class={cn(popoverItemClass, 'text-left')}
                  aria-current={isLoaded(example) ? 'true' : undefined}
                  onclick={() => loadSampleDiagram(sample, example)}>
                  {example.title}
                </Popover.Close>
              {/each}
            </Popover.Content>
          </Popover.Root>
        {:else}
          {@render tile(sample, { onclick: () => loadSampleDiagram(sample, samples[sample][0]) })}
        {/if}
      {/each}
    </div>
  {/if}
</section>
