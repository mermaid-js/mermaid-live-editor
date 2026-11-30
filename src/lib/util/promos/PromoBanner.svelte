<script lang="ts">
  import type { PromoItem } from '#lib/util/promos/promo.svelte.js';
  import { untrack, type Snippet } from 'svelte';
  import { fade } from 'svelte/transition';

  interface Props {
    closeBanner: Snippet;
    items: readonly PromoItem[];
  }

  let { closeBanner, items }: Props = $props();

  let index = $state(untrack(() => Math.floor(Math.random() * items.length)));
  let shouldAnimate = $state(true);

  const currentItem = $derived(items.length > 0 ? items[index % items.length] : undefined);

  $effect(() => {
    if (items.length <= 1) {
      return;
    }
    const interval = setInterval(() => {
      if (shouldAnimate) {
        index = (index + 1) % items.length;
      }
    }, 5000);
    return () => clearInterval(interval);
  });
</script>

{#if currentItem}
  <div
    class="flex w-full items-center bg-[#E0095F] p-1.5"
    role="banner"
    onmouseenter={() => (shouldAnimate = false)}
    onmouseleave={() => (shouldAnimate = true)}>
    <div class="grid grow">
      {#if items.length > 1}
        {#key currentItem}
          <a
            href={currentItem.href()}
            target="_blank"
            rel="noopener noreferrer"
            class="col-start-1 row-start-1 flex items-center justify-center gap-4 no-underline"
            in:fade={{ delay: 800 }}
            out:fade={{ duration: 1000 }}>
            <span class="text-base tracking-wider text-white">{currentItem.label}</span>
            <span
              class="shrink-0 rounded-md bg-[#1E1A2E] px-3 py-1.5 text-base font-semibold tracking-wide text-white hover:bg-[#261A56]">
              {currentItem.cta}
            </span>
          </a>
        {/key}
      {:else}
        <a
          href={currentItem.href()}
          target="_blank"
          rel="noopener noreferrer"
          class="col-start-1 row-start-1 flex items-center justify-center gap-4 no-underline">
          <span class="text-base tracking-wider text-white">{currentItem.label}</span>
          <span
            class="shrink-0 rounded-md bg-[#1E1A2E] px-3 py-1.5 text-base font-semibold tracking-wide text-white hover:bg-[#261A56]">
            {currentItem.cta}
          </span>
        </a>
      {/if}
    </div>
    {@render closeBanner()}
  </div>
{/if}
