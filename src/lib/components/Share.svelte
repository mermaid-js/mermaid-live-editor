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
  import { urls, validatedState } from '#lib/util/state.svelte.js';
  import { logMermaidChartClick } from '#lib/util/stats.js';
  import { copyToClipboard } from '#lib/util/util.js';
  import { asset, resolve } from '$app/paths';
  import ChevronDown from 'lucide-svelte/icons/chevron-down';
  import ExternalLink from 'lucide-svelte/icons/external-link';
  import Link from 'lucide-svelte/icons/link';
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
  // Deliberate initial-value capture: the embed form seeds from the config at
  // mount time and then owns its values.
  // svelte-ignore state_referenced_locally
  const initialConfig = sanitizedConfig;
  const initialTheme = (initialConfig.theme as string | undefined) ?? 'default';
  let theme = $state(initialTheme);
  const initialHandDrawn =
    (initialConfig as { handDrawn?: boolean }).handDrawn === true ||
    (initialConfig as { look?: unknown }).look === 'handDrawn';
  let look = $state<(typeof MERMAID_LOOKS)[number]>(initialHandDrawn ? 'handDrawn' : 'classic');
  let mode = $state<EmbedMode>(isDarkTheme(initialTheme) ? 'dark' : 'light');
  let controls = $state(true);
  let grid = $state(true);
  let width = $state('100%');
  let height = $state('480');
  let format = $state<'iframe' | 'webComponent'>('iframe');
  let showPreview = $state(false);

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

<Dialog.Root>
  <Dialog.Trigger class={buttonVariants({ size: 'sm' })}>Share</Dialog.Trigger>
  <Dialog.Content
    class="max-h-[90vh] w-[calc(100%-2rem)] gap-5 overflow-y-auto rounded-xl p-5 sm:max-w-xl sm:p-6">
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
        This link opens the current version. Later edits won’t change it.
      </Dialog.Description>
      <CopyInput value={snapshotUrl} label="Copy link" inputLabel="Snapshot link" />
    </div>

    {#if canShareLive}
      <div class="flex flex-col items-start gap-2 rounded-lg bg-muted p-4">
        <h2 class="flex items-center gap-2 font-medium">
          <img class="size-5" src={asset('mermaidchart-logo.svg')} alt="" />
          Share a live diagram
        </h2>
        <p class="text-sm text-muted-foreground">
          Save a copy in Mermaid.ai and select <strong>Share</strong>. Edits to that copy appear at
          the same link.
        </p>
        <Button
          variant="outline"
          class="mt-1 [&_svg]:size-4"
          href={urls.current.mermaidChart({ medium: 'save_diagram', campaign: 'share_live' }).save}
          target="_blank"
          rel="noopener noreferrer"
          onclick={() => logMermaidChartClick('shareLive')}>
          Open in Mermaid.ai <ExternalLink aria-hidden="true" />
        </Button>
      </div>
    {/if}

    <details class="group min-w-0 border-t pt-4">
      <summary
        class="flex cursor-pointer list-none items-center gap-2 rounded-sm font-medium [&::-webkit-details-marker]:hidden">
        <CodeIcon class="size-5" /> Embed
        <ChevronDown class="ml-auto size-4 group-open:rotate-180" />
      </summary>
      <div class="mt-3 flex flex-col gap-3">
        <p class="text-sm text-muted-foreground">Embed this snapshot on your website or blog.</p>
        <div class="grid grid-cols-2 gap-3">
          <label class="flex flex-col gap-1 text-sm">
            Theme
            <select
              bind:value={theme}
              class="h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground">
              {#each MERMAID_THEMES as themeName (themeName)}
                <option value={themeName}>{themeName}</option>
              {/each}
            </select>
          </label>
          <label class="flex flex-col gap-1 text-sm">
            Look
            <select
              bind:value={look}
              class="h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground">
              {#each MERMAID_LOOKS as lookName (lookName)}
                <option value={lookName}>{lookName}</option>
              {/each}
            </select>
          </label>
          <label class="flex flex-col gap-1 text-sm">
            Width
            <Input bind:value={width} />
          </label>
          <label class="flex flex-col gap-1 text-sm">
            Height
            <Input bind:value={height} />
          </label>
        </div>
        <div class="flex flex-wrap items-center gap-4">
          <ToggleGroup.Root
            type="single"
            variant="outline"
            value={mode}
            onValueChange={(value) => {
              if (value === 'light' || value === 'dark') {
                mode = value;
              }
            }}>
            <ToggleGroup.Item value="light">Light</ToggleGroup.Item>
            <ToggleGroup.Item value="dark">Dark</ToggleGroup.Item>
          </ToggleGroup.Root>
          <label class="flex items-center gap-2 text-sm">
            <Switch bind:checked={controls} />
            Controls
          </label>
          <label class="flex items-center gap-2 text-sm">
            <Switch bind:checked={grid} />
            Grid
          </label>
          <label class="flex items-center gap-2 text-sm">
            <Switch bind:checked={showPreview} />
            Preview
          </label>
        </div>
        {#if showPreview}
          <iframe
            data-testid={TID.embedPreview}
            src={embedUrls.url}
            title="Embed preview"
            class="h-52 w-full rounded-lg border"
            sandbox={EMBED_IFRAME_SANDBOX}></iframe>
        {/if}
        <div class="flex items-start gap-2">
          <div class="flex min-w-0 flex-1 flex-col gap-2">
            <ToggleGroup.Root
              type="single"
              variant="outline"
              value={format}
              onValueChange={(value) => {
                if (value === 'iframe' || value === 'webComponent') {
                  format = value;
                }
              }}>
              <ToggleGroup.Item value="iframe">iframe</ToggleGroup.Item>
              <ToggleGroup.Item value="webComponent">Web component</ToggleGroup.Item>
            </ToggleGroup.Root>
            <textarea
              data-testid={TID.embedSnippet}
              readonly
              rows="4"
              class="w-full rounded-md border border-input bg-background p-2 font-mono text-xs text-foreground"
              value={snippet}></textarea>
          </div>
          <CopyButton onclick={() => copyToClipboard(snippet)} />
        </div>
      </div>
    </details>
  </Dialog.Content>
</Dialog.Root>
