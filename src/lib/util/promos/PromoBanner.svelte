<script lang="ts">
  import type { PromoItem, PromoVariant } from '#lib/util/promos/promo.svelte.js';
  import { untrack, type Snippet } from 'svelte';
  import { fade } from 'svelte/transition';
  import ArrowIcon from '~icons/material-symbols/arrow-forward-rounded';

  interface Props {
    closeBanner: Snippet;
    items: readonly PromoItem[];
    onclick?: (item: PromoItem) => void;
    variant?: PromoVariant;
  }

  let { closeBanner, items, onclick, variant }: Props = $props();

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
    class="flex w-full items-center p-1.5 {variant === 'product-hunt'
      ? 'bg-[#ff6154] text-white'
      : 'bg-[#E0095F]'}"
    role="banner"
    onmouseenter={() => (shouldAnimate = false)}
    onmouseleave={() => (shouldAnimate = true)}>
    <div class="grid grow">
      {#if items.length > 1}
        {#key currentItem}
          {@const item = currentItem}
          <a
            href={item.href()}
            target="_blank"
            rel="noopener noreferrer"
            onclick={() => onclick?.(item)}
            class="col-start-1 row-start-1 flex items-center justify-center gap-4 no-underline"
            in:fade={{ delay: 800 }}
            out:fade={{ duration: 1000 }}>
            <span class="text-base tracking-wider text-white">{item.label}</span>
            <span
              class="shrink-0 rounded-md bg-[#1E1A2E] px-3 py-1.5 text-base font-semibold tracking-wide text-white hover:bg-[#261A56]">
              {item.cta}
            </span>
          </a>
        {/key}
      {:else if variant === 'product-hunt'}
        {@const item = currentItem}
        <a
          href={item.href()}
          target="_blank"
          rel="noopener noreferrer"
          onclick={() => onclick?.(item)}
          class="col-start-1 row-start-1 flex items-center justify-center gap-3 no-underline">
          <svg class="hidden size-6 shrink-0 sm:block" viewBox="0 0 40 40" aria-hidden="true">
            <circle cx="20" cy="20" r="20" fill="#fff" />
            <path
              fill="#ff6154"
              d="M22.667 20H17v-6h5.667a3 3 0 0 1 0 6m0-10H13v20h4v-6h5.667a7 7 0 1 0 0-14" />
          </svg>
          <span class="text-base font-semibold tracking-wide text-white">{item.label}</span>
          <span
            class="flex shrink-0 items-center gap-1.5 rounded-md bg-white px-3 py-1.5 text-base font-semibold tracking-wide text-[#ff6154] hover:bg-white/90">
            {item.cta}
            <ArrowIcon class="size-4" aria-hidden="true" />
          </span>
        </a>
      {:else}
        {@const item = currentItem}
        <a
          href={item.href()}
          target="_blank"
          rel="noopener noreferrer"
          onclick={() => onclick?.(item)}
          class="col-start-1 row-start-1 flex items-center justify-center gap-4 no-underline">
          <span class="text-base tracking-wider text-white">{item.label}</span>
          <span
            class="shrink-0 rounded-md bg-[#1E1A2E] px-3 py-1.5 text-base font-semibold tracking-wide text-white hover:bg-[#261A56]">
            {item.cta}
          </span>
        </a>
      {/if}
    </div>
    {@render closeBanner()}
  </div>
{/if}
