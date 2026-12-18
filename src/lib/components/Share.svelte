<script lang="ts">
  import { Button, buttonVariants } from '#lib/components/ui/button/index.js';
  import * as Dialog from '#lib/components/ui/dialog/index.js';
  import { Input } from '#lib/components/ui/input/index.js';
  import { Switch } from '#lib/components/ui/switch/index.js';
  import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
  import { MERMAID_LOOKS, MERMAID_THEMES, TID } from '#lib/constants.js';
  import { describeDiagram } from '#lib/util/diagramTypes.js';
  import { isDarkTheme, type EmbedMode } from '#lib/util/embed.js';
  import { EMBED_IFRAME_SANDBOX, buildEmbedSnippets, buildEmbedUrls } from '#lib/util/embedCode.js';
  import { env } from '#lib/util/env.js';
  import { silentlySanitizeConfig } from '#lib/util/sanitize.js';
  import { setUrlSync, urlSync, urls, validatedState } from '#lib/util/state.svelte.js';
  import { logMermaidChartClick } from '#lib/util/stats.js';
  import { copyToClipboard } from '#lib/util/util.js';
  import { asset, resolve } from '$app/paths';
  import ArrowLeft from 'lucide-svelte/icons/arrow-left';
  import Check from 'lucide-svelte/icons/check';
  import ChevronRight from 'lucide-svelte/icons/chevron-right';
  import ExternalLink from 'lucide-svelte/icons/external-link';
  import Link from 'lucide-svelte/icons/link';
  import Moon from 'lucide-svelte/icons/moon';
  import Sun from 'lucide-svelte/icons/sun';
  import { tick } from 'svelte';
  import CodeIcon from '~icons/material-symbols/code';
  import ShareIcon from '~icons/material-symbols/share';
  import CopyButton from './CopyButton.svelte';
  import CopyInput from './CopyInput.svelte';

  // The address bar can lag behind the diagram while its hash update is debounced.
  const snapshotUrl = $derived(
    `${window.location.origin}${window.location.pathname}#${validatedState.current.serialized}`
  );
  const canShareLive = $derived(
    env.isEnabledMermaidChartLinks &&
      describeDiagram(validatedState.current.diagramType)?.externalServices
  );
  const sanitizedConfig = $derived(silentlySanitizeConfig(validatedState.current.mermaid));
  // Start from the current diagram, including changes made after the editor mounted.
  let theme = $derived<string>(sanitizedConfig.theme ?? 'default');
  let look = $derived<(typeof MERMAID_LOOKS)[number]>(
    (sanitizedConfig as { handDrawn?: boolean }).handDrawn === true ||
      (sanitizedConfig as { look?: unknown }).look === 'handDrawn'
      ? 'handDrawn'
      : 'classic'
  );
  let mode = $derived<EmbedMode>(isDarkTheme(theme) ? 'dark' : 'light');
  let controls = $state(true);
  let grid = $state(true);
  let width = $state('100%');
  let height = $state('480');
  let format = $state<'iframe' | 'webComponent'>('iframe');
  let embedding = $state(false);
  let embedButton = $state<HTMLButtonElement>();
  let backButton = $state<HTMLButtonElement>();

  const switchView = async (showEmbed: boolean) => {
    embedding = showEmbed;
    await tick();
    (showEmbed ? backButton : embedButton)?.focus();
  };

  const trackLiveShare = (event: MouseEvent) => {
    if (event.button === 0 || event.button === 1) {
      logMermaidChartClick('shareLive');
    }
  };

  // The expensive half (config sanitize + pako serialize) is independent of
  // width/height, so typing in the size inputs only re-runs the snippet strings.
  const embedUrls = $derived(
    buildEmbedUrls({
      code: validatedState.current.code,
      config: sanitizedConfig,
      controls,
      grid,
      host: window.location.origin + resolve('/(app)'),
      look,
      mode,
      theme
    })
  );
  const snippets = $derived(buildEmbedSnippets(embedUrls, { height, width }));
  const snippet = $derived(format === 'webComponent' ? snippets.webComponent : snippets.iframe);
</script>

<Dialog.Root
  onOpenChange={(open) => {
    if (open) embedding = false;
  }}>
  <Dialog.Trigger class={buttonVariants({ size: 'sm' })}>Share</Dialog.Trigger>
  <Dialog.Content
    class={[
      'max-h-[90dvh] w-[calc(100%-2rem)] gap-5 overflow-y-auto rounded-xl p-5 sm:p-6',
      embedding ? 'max-w-4xl max-sm:gap-3 max-sm:p-4' : 'sm:max-w-xl'
    ]}>
    {#if embedding}
      <Dialog.Header class="text-left">
        <div class="flex items-center gap-2">
          <button
            type="button"
            bind:this={backButton}
            aria-label="Back to sharing"
            class="-ml-1.5 rounded-md p-1.5 hover:bg-muted"
            onclick={() => switchView(false)}>
            <ArrowLeft class="size-5" />
          </button>
          <Dialog.Title class="text-xl">Embed diagram</Dialog.Title>
        </div>
        <Dialog.Description>Paste this code into your site to embed a snapshot.</Dialog.Description>
      </Dialog.Header>
      {@render embedSettings()}
    {:else}
      <Dialog.Header>
        <Dialog.Title class="flex items-center gap-2 text-xl">
          <ShareIcon class="size-5" /> Share diagram
        </Dialog.Title>
      </Dialog.Header>

      <div class="flex min-w-0 flex-col gap-2">
        <h2 class="flex items-center gap-2 font-medium">
          <Link class="size-4" /> Snapshot link
        </h2>
        <Dialog.Description>
          This link captures the current version of your diagram.
        </Dialog.Description>
        <CopyInput value={snapshotUrl} label="Copy link" inputLabel="Snapshot link" />
        <label class="flex items-center gap-2 text-sm">
          <Switch
            data-testid={TID.urlSyncToggle}
            checked={urlSync.enabled}
            onCheckedChange={(checked) => setUrlSync(checked)} />
          Keep the address bar in sync with the diagram
        </label>
        <Dialog.Description>
          The snapshot link contains the whole diagram. When syncing is off, the address bar stays
          the same while you edit and the diagram stays out of your browser history; it is still
          saved in this browser.
        </Dialog.Description>
      </div>

      {#if canShareLive}
        <div class="flex flex-col items-start gap-2 rounded-lg bg-muted p-4">
          <h2 class="flex items-center gap-2 font-medium">
            <img class="size-5" src={asset('mermaidchart-logo.svg')} alt="" />
            Want a link that stays up to date?
          </h2>
          <p class="text-sm text-muted-foreground">
            Save a copy in Mermaid.ai and share it from there.
          </p>
          <ul class="flex flex-col gap-1.5 text-sm">
            {#each ['Share one link that updates as you edit', 'Collect comments and feedback', 'Collaborate with your team'] as benefit (benefit)}
              <li class="flex items-start gap-2">
                <Check class="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
                {benefit}
              </li>
            {/each}
          </ul>
          <Button
            variant="outline"
            class="mt-1 [&_svg]:size-4"
            href={urls.current.mermaidChart({ medium: 'save_diagram', campaign: 'share_live' })
              .save}
            target="_blank"
            rel="noopener noreferrer"
            onclick={trackLiveShare}
            onauxclick={trackLiveShare}>
            Save to Mermaid.ai <ExternalLink aria-hidden="true" />
          </Button>
        </div>
      {/if}

      <button
        type="button"
        bind:this={embedButton}
        class="flex items-center gap-3 border-t pt-4 text-left font-medium hover:text-accent"
        onclick={() => switchView(true)}>
        <CodeIcon class="size-5" /> Embed
        <ChevronRight class="ml-auto size-4" />
      </button>
    {/if}
  </Dialog.Content>
</Dialog.Root>

{#snippet embedSettings()}
  <div class="grid min-w-0 gap-3 md:grid-cols-[minmax(0,1fr)_18rem] md:gap-6">
    <div class="h-52 overflow-hidden rounded-lg border md:h-full md:min-h-80">
      <iframe
        data-testid={TID.embedPreview}
        src={embedUrls.url}
        title="Embed preview"
        class="h-full w-full origin-top-left max-[500px]:h-[150%] max-[500px]:w-[150%] max-[500px]:scale-[0.66667]"
        sandbox={EMBED_IFRAME_SANDBOX}></iframe>
    </div>

    <div class="flex min-w-0 flex-col gap-3 text-sm md:gap-4">
      <div class="grid grid-cols-2 gap-2 md:gap-3">
        <label class="flex min-w-0 flex-col gap-1.5">
          Theme
          <select
            bind:value={theme}
            class="h-9 rounded-md border border-input bg-background px-2 capitalize shadow-sm">
            {#each MERMAID_THEMES as themeName (themeName)}
              <option value={themeName}>{themeName.replaceAll('-', ' ')}</option>
            {/each}
          </select>
        </label>
        <label class="flex min-w-0 flex-col gap-1.5">
          Look
          <select
            bind:value={look}
            class="h-9 rounded-md border border-input bg-background px-2 shadow-sm">
            {#each MERMAID_LOOKS as lookName (lookName)}
              <option value={lookName}>
                {lookName === 'handDrawn' ? 'Hand drawn' : 'Classic'}
              </option>
            {/each}
          </select>
        </label>
        <label class="flex min-w-0 flex-col gap-1.5">
          Width
          <Input bind:value={width} placeholder="100%" />
        </label>
        <label class="flex min-w-0 flex-col gap-1.5">
          Height
          <Input bind:value={height} placeholder="480" />
        </label>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
        Background
        <ToggleGroup.Root
          type="single"
          aria-label="Background"
          class="gap-0 rounded-lg bg-muted p-1"
          size="sm"
          value={mode}
          onValueChange={(value) => {
            if (value === 'light' || value === 'dark') mode = value;
          }}>
          <ToggleGroup.Item
            value="light"
            class="gap-1.5 data-[state=on]:bg-background data-[state=on]:shadow-sm [&_svg]:size-4">
            <Sun /> Light
          </ToggleGroup.Item>
          <ToggleGroup.Item
            value="dark"
            class="gap-1.5 data-[state=on]:bg-background data-[state=on]:shadow-sm [&_svg]:size-4">
            <Moon /> Dark
          </ToggleGroup.Item>
        </ToggleGroup.Root>
      </div>
      <label class="flex items-center justify-between gap-2">
        Show controls
        <Switch bind:checked={controls} />
      </label>
      <label class="flex items-center justify-between gap-2">
        Show grid
        <Switch bind:checked={grid} />
      </label>
    </div>
  </div>

  <div class="flex min-w-0 flex-col gap-2 border-t pt-3 sm:gap-3 sm:pt-4">
    <div class="flex flex-wrap items-center justify-between gap-2 max-[450px]:[&>*]:w-full">
      <ToggleGroup.Root
        type="single"
        aria-label="Embed format"
        class="gap-0 rounded-lg bg-muted p-1"
        size="sm"
        value={format}
        onValueChange={(value) => {
          if (value === 'iframe' || value === 'webComponent') format = value;
        }}>
        <ToggleGroup.Item
          value="iframe"
          class="grow px-3 whitespace-nowrap data-[state=on]:bg-background data-[state=on]:shadow-sm">
          iframe
        </ToggleGroup.Item>
        <ToggleGroup.Item
          value="webComponent"
          class="grow px-3 whitespace-nowrap data-[state=on]:bg-background data-[state=on]:shadow-sm">
          Web component
        </ToggleGroup.Item>
      </ToggleGroup.Root>
      <CopyButton label="Copy code" variant="accent" onclick={() => copyToClipboard(snippet)} />
    </div>
    <textarea
      data-testid={TID.embedSnippet}
      aria-label="Embed code"
      readonly
      rows={format === 'iframe' ? 1 : 4}
      wrap="off"
      class="w-full resize-none rounded-lg border bg-muted/60 p-3 font-mono text-xs leading-5"
      onclick={(event) => event.currentTarget.select()}
      value={snippet}></textarea>
  </div>
{/snippet}
