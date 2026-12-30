<script lang="ts" module>
  import { logEvent, logMermaidChartClick } from '#lib/util/stats.js';
  import { version } from '@mermaid-js/mermaid-max/package.json';

  void logEvent('version', {
    mermaidVersion: version
  });
</script>

<script lang="ts">
  import { resolve } from '$app/paths';
  import Snowfall from '#lib/components/Snowfall.svelte';
  import MainMenu from '#lib/components/MainMenu.svelte';
  import { Button } from '#lib/components/ui/button/index.js';
  import {
    dismissPromotion,
    getActivePromotion,
    type PromoItem
  } from '#lib/util/promos/promo.svelte.js';
  import PromoBanner from '#lib/util/promos/PromoBanner.svelte';
  import { untrack, type Snippet } from 'svelte';
  import MermaidIcon from '~icons/custom/mermaid';
  import CloseIcon from '~icons/material-symbols/close-rounded';

  interface Props {
    mobileMenu?: Snippet;
    children: Snippet;
    hidePromotion?: boolean;
  }

  let { children, mobileMenu, hidePromotion = false }: Props = $props();

  let activePromotion = $state(untrack(() => (hidePromotion ? undefined : getActivePromotion())));

  const trackBannerClick = (item: PromoItem) => {
    if (!activePromotion) {
      return;
    }
    logEvent('bannerClick', {
      ...(item.campaign && { campaign: item.campaign }),
      promotion: activePromotion.id
    });
    logMermaidChartClick('banner');
  };

  const closeActivePromotion = () => {
    if (!activePromotion) {
      return;
    }
    logEvent('bannerClose', {
      promotion: activePromotion.id
    });
    dismissPromotion(activePromotion.id);
    activePromotion = undefined;
  };

  // The editor is often left open for days, so swap out a promotion whose time
  // is up without waiting for a reload.
  const promotionCheckIntervalMs = 30_000;
  $effect(() => {
    if (hidePromotion) {
      return;
    }
    const interval = setInterval(() => {
      if (activePromotion?.endDate && activePromotion.endDate.getTime() <= Date.now()) {
        activePromotion = getActivePromotion();
      }
    }, promotionCheckIntervalMs);
    return () => clearInterval(interval);
  });
</script>

{#if activePromotion}
  <div class="top-bar z-10 hidden h-fit w-full bg-primary sm:flex">
    <div class="flex grow">
      {#key activePromotion.id}
        <PromoBanner
          items={activePromotion.items}
          onclick={trackBannerClick}
          variant={activePromotion.variant}
          {closeBanner} />
      {/key}
    </div>
    {#snippet closeBanner()}
      <Button
        title="Dismiss banner"
        variant="ghost"
        class="hover:bg-transparent hover:text-[#261A56]"
        size="sm"
        onclick={closeActivePromotion}>
        <CloseIcon />
      </Button>
    {/snippet}
  </div>
{/if}

<nav
  class="z-50 grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-2 py-3 sm:flex sm:justify-between sm:px-4 md:px-6 md:py-4">
  <div class="flex items-center gap-1 sm:gap-2">
    <MainMenu {mobileMenu} />
    <div class="snow-logo relative -my-3 py-3">
      <a
        href={resolve('/(app)')}
        aria-label="Mermaid Live Editor"
        class="flex items-center gap-2 font-semibold whitespace-nowrap">
        <MermaidIcon class="size-6" />
        <span class="hidden md:inline"><span class="text-accent">Mermaid</span> Live Editor</span>
      </a>
      <Snowfall />
    </div>
  </div>
  <div id="menu" class="contents items-center gap-2 sm:flex md:gap-3">
    {@render children()}
  </div>
</nav>
