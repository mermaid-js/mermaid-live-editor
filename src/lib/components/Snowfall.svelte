<script lang="ts">
  import { persisted } from '#lib/util/persist.svelte.js';
  import { onMount } from 'svelte';
  import { prefersReducedMotion } from 'svelte/motion';
  import CloseIcon from '~icons/material-symbols/close-rounded';
  import Snowflake from '~icons/material-symbols/ac-unit-rounded';

  const snowEnabled = persisted('snowfall2026', true);
  let snowSeason = $state(false);

  onMount(() => {
    const now = Date.now();
    const remaining = new Date(2027, 0, 1).getTime() - now;
    if (now < new Date(2026, 11, 23).getTime() || remaining <= 0) {
      return;
    }
    snowSeason = true;
    const timer = setTimeout(() => (snowSeason = false), remaining);
    return () => clearTimeout(timer);
  });
</script>

{#if snowSeason && snowEnabled.value && !prefersReducedMotion.current}
  <span
    aria-hidden="true"
    class="pointer-events-none absolute -inset-x-1 inset-y-0 overflow-hidden text-sky-400 dark:text-sky-100 print:hidden">
    <svg class="absolute top-1.5 left-1" width="24" height="10" viewBox="0 0 24 10">
      <path
        fill="#f5fcff"
        stroke="#9dd9ff"
        d="M1 8Q0 4 5 4Q8 0 13 3Q21 1 23 7Q22 10 18 8Q15 7 13 9Q9 10 7 8Q3 7 1 8Z" />
    </svg>
    {#each [4, 42, 78, 19, 59, 89, 31, 69, 10, 50, 83, 25, 96, 38, 64, 15] as x, i (x)}
      <span
        class="flake absolute top-0 grid place-items-center"
        style:left={x + '%'}
        style:animation-delay={-i * 1.37 + 's'}
        style:animation-duration={4 + (i % 4) + 's'}>
        {#if i % 3 === 0}
          <Snowflake class="size-3" />
        {:else}
          <span class="size-[3px] rounded-full bg-current"></span>
        {/if}
      </span>
    {/each}
  </span>

  <button
    type="button"
    title="Dismiss snow"
    aria-label="Dismiss snow"
    class="dismiss absolute top-0 -right-5 grid size-6 place-items-center rounded-full text-muted-foreground hover:text-foreground print:hidden"
    onclick={() => (snowEnabled.value = false)}>
    <CloseIcon class="size-4 rounded-full bg-background/90 ring-1 ring-border" />
  </button>
{/if}

<style>
  @media (hover: hover) {
    .dismiss {
      opacity: 0;
      pointer-events: none;
      transition: opacity 120ms;
    }

    :global(.snow-logo:hover) .dismiss,
    .dismiss:focus-visible {
      opacity: 1;
      pointer-events: auto;
    }
  }

  .flake {
    animation: drift linear infinite;
  }
  @media (width < 768px) {
    .flake:nth-of-type(n + 4) {
      display: none;
    }
  }
  @keyframes drift {
    0% {
      transform: translate(-50%, -12px);
      opacity: 0;
    }
    25% {
      opacity: 1;
    }
    50% {
      transform: translate(calc(-50% + 5px), 17px) rotate(45deg);
      opacity: 0.65;
    }
    75% {
      opacity: 0.45;
    }
    100% {
      transform: translate(-50%, 47px) rotate(90deg);
      opacity: 0;
    }
  }
</style>
