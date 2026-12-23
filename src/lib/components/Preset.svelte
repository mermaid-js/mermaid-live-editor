<script lang="ts">
  import Card from '#lib/components/Card/Card.svelte';
  import { menuPopoverClass, popoverItemClass } from '#lib/components/ui/menuStyles.js';
  import * as Popover from '#lib/components/ui/popover/index.js';
  import { describeDiagram } from '#lib/util/diagramTypes.js';
  import { getSampleDiagrams, prefetchDiagram, type SampleExample } from '#lib/util/mermaid.js';
  import { sampleTypes } from '#lib/util/sampleTypes.js';
  import { updateCode, validatedState } from '#lib/util/state.svelte.js';
  import { logEvent } from '#lib/util/stats.js';
  import { cn } from '#lib/utils.js';
  import ShapesIcon from '~icons/material-symbols/account-tree-outline-rounded';
  import CheckIcon from '~icons/material-symbols/check-rounded';

  const extras: Record<string, SampleExample[]> = {
    ZenUML: [
      {
        title: 'Order Service',
        isDefault: true,
        code: `zenuml
    title Order Service
    @Actor Client #FFEBE6
    @Boundary OrderController #0747A6
    @EC2 <<BFF>> OrderService #E3FCEF
    group BusinessService {
      @Lambda PurchaseService
      @AzureFunction InvoiceService
    }

    @Starter(Client)
    // \`POST /orders\`
    OrderController.post(payload) {
      OrderService.create(payload) {
        order = new Order(payload)
        if(order != null) {
          par {
            PurchaseService.createPO(order)
            InvoiceService.createInvoice(order)
          }
        }
      }
    }
    `
      }
    ]
  };

  const samples = { ...getSampleDiagrams(), ...extras };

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

  // Follow the editor. The type is unknown while the code has a syntax error, so keep the last one.
  let lastType: string | undefined;
  const currentType = $derived.by(() => {
    lastType = describeDiagram(validatedState.current.diagramType)?.id ?? lastType;
    return lastType;
  });
  const currentSample = $derived(
    currentType && diagramOrder.find((sample) => sampleTypes[sample]?.type === currentType)
  );
  const loadedExample = $derived(
    currentSample
      ? samples[currentSample].find(({ code }) => code === validatedState.current.code)
      : undefined
  );

  let openSample = $state<string>();

  const setOpen = (sample: string, open: boolean) => {
    if (!open) {
      if (openSample === sample) {
        openSample = undefined;
      }
      return;
    }
    // Reopening the menu keeps the example that is already loaded.
    if (sample !== currentSample || !loadedExample) {
      loadSampleDiagram(sample, samples[sample][0]);
    }
    openSample = samples[sample].length > 1 ? sample : undefined;
  };
</script>

{#snippet tile(sample: string, props: Record<string, unknown>)}
  {@const [example] = samples[sample]}
  <button
    type="button"
    aria-current={sample === currentSample}
    class="group flex flex-col items-center gap-1 rounded-md px-1 py-1.5 text-center text-xs leading-tight outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-[current=true]:bg-primary aria-[current=true]:text-primary-foreground"
    onpointerenter={() => void prefetchDiagram(example.code)}
    onfocus={() => void prefetchDiagram(example.code)}
    {...props}>
    <svg
      viewBox="0 0 32 24"
      class="h-6 w-8 shrink-0 text-muted-foreground group-hover:text-accent! group-aria-[current=true]:text-primary-foreground"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true">
      <path d={sampleTypes[sample]?.glyph ?? sampleTypes.Block.glyph} />
    </svg>
    <span>{sample}</span>
  </button>
{/snippet}

<Card title="Sample Diagrams" isOpen icon={{ component: ShapesIcon }}>
  <div
    class="grid h-60 grid-cols-[repeat(auto-fill,minmax(5rem,1fr))] content-start gap-1 overflow-y-auto p-2">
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
                aria-current={example === loadedExample}
                onclick={() => loadSampleDiagram(sample, example)}>
                {example.title}
                {#if example === loadedExample}
                  <CheckIcon class="ml-auto" />
                {/if}
              </Popover.Close>
            {/each}
          </Popover.Content>
        </Popover.Root>
      {:else}
        {@render tile(sample, { onclick: () => setOpen(sample, true) })}
      {/if}
    {/each}
  </div>
</Card>
