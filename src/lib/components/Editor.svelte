<script lang="ts">
  import DesktopEditor from '#lib/components/DesktopEditor.svelte';
  import McWrapper from '#lib/components/McWrapper.svelte';
  import MermaidChartIcon from '#lib/components/MermaidChartIcon.svelte';
  import MobileEditor from '#lib/components/MobileEditor.svelte';
  import { Button } from '#lib/components/ui/button/index.js';
  import { TID } from '#lib/constants.js';
  import { env } from '#lib/util/env.js';
  import { updateCode, updateConfig, urls, validatedState } from '#lib/util/state.svelte.js';
  import { logMermaidChartClick } from '#lib/util/stats.js';
  import { debounce } from 'lodash-es';
  import ExclamationCircleIcon from '~icons/material-symbols/error-outline-rounded';

  const { isMobile }: { isMobile: boolean } = $props();
  const onUpdate = (text: string) => {
    if (validatedState.current.editorMode === 'code') {
      updateCode(text, { debounce: true });
    } else {
      updateConfig(text, { debounce: true });
    }
  };

  let showError = $state(false);

  const showErrorDebounced = debounce(() => {
    showError = true;
  }, 3000);

  $effect(() => {
    if (validatedState.current.error) {
      showErrorDebounced();
    } else {
      showErrorDebounced.cancel();
      showError = false;
    }

    return () => {
      showErrorDebounced.cancel();
    };
  });
</script>

<div class="flex h-full flex-col">
  <!-- The code makes room for the error, but always keeps the line being edited. -->
  <div class="h-full min-h-12 shrink-[999]">
    {#if isMobile}
      <MobileEditor {onUpdate} />
    {:else}
      <DesktopEditor {onUpdate} />
    {/if}
  </div>
  {#if showError && validatedState.current.error instanceof Error}
    <div class="flex min-h-0 flex-col text-sm" data-testid={TID.errorContainer}>
      <div class="flex shrink-0 items-center justify-between gap-2 bg-slate-900 p-2 text-white">
        <div class="flex w-fit items-center gap-2">
          <ExclamationCircleIcon class="size-6 text-destructive" aria-hidden="true" />
          <div class="flex flex-col">
            <p>Syntax error</p>
            {#if env.isEnabledMermaidChartLinks && validatedState.current.editorMode === 'code'}
              <p class="text-xs text-white/60" data-testid={TID.aiHelpText}>
                Create a free account to repair with AI
              </p>
            {/if}
          </div>
        </div>
        {#if validatedState.current.editorMode === 'code'}
          <McWrapper>
            <Button
              variant="accent"
              size="sm"
              data-testid={TID.aiRepairButton}
              href={urls.current.mermaidChart({ medium: 'ai_repair' }).save}
              target="_blank"
              onclick={() => logMermaidChartClick('aiRepair')}>
              <MermaidChartIcon />
              AI Repair
            </Button>
          </McWrapper>
        {/if}
      </div>
      <output
        class="max-h-32 min-h-11 overflow-auto bg-muted p-2"
        name="mermaid-error"
        for="editor">
        <pre>{validatedState.current.error?.toString()}</pre>
      </output>
    </div>
  {/if}
</div>
