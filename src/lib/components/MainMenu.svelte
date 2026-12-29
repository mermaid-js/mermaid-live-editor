<script lang="ts">
  import { browser } from '$app/env';
  import McWrapper from '#lib/components/McWrapper.svelte';
  import {
    menuHeadingClass,
    menuItemClass,
    menuSeparatorClass,
    menuSurfaceClass
  } from '#lib/components/menuStyles.js';
  import { Button } from '#lib/components/ui/button/index.js';
  import * as Dialog from '#lib/components/ui/dialog/index.js';
  import { Input } from '#lib/components/ui/input/index.js';
  import { Switch } from '#lib/components/ui/switch/index.js';
  import { TID } from '#lib/constants.js';
  import { pickDiagramFile } from '#lib/util/diagramFile.js';
  import { env } from '#lib/util/env.js';
  import { urls, validatedState } from '#lib/util/state.svelte.js';
  import { logEvent, logMermaidChartClick } from '#lib/util/stats.js';
  import { cn } from '#lib/utils.js';
  import { DropdownMenu as Menu } from 'bits-ui';
  import { mode, setMode } from 'mode-watcher';
  import type { Component, Snippet } from 'svelte';
  import MermaidTailIcon from '~icons/custom/mermaid-tail';
  import GithubIcon from '~icons/fa7-brands/github';
  import AddIcon from '~icons/material-symbols/add-2-rounded';
  import BookIcon from '~icons/material-symbols/book-2-outline-rounded';
  import Chevron from '~icons/material-symbols/chevron-right-rounded';
  import DuplicateIcon from '~icons/material-symbols/content-copy-outline-rounded';
  import ContrastIcon from '~icons/material-symbols/contrast';
  import PluginIcon from '~icons/material-symbols/electrical-services-rounded';
  import FileOpenIcon from '~icons/material-symbols/file-open-outline-rounded';
  import LinkIcon from '~icons/material-symbols/link-rounded';
  import MenuIcon from '~icons/material-symbols/menu-rounded';
  import CommunityIcon from '~icons/material-symbols/person-play-outline-rounded';
  import MermaidChartIcon from './MermaidChartIcon.svelte';

  let { mobileMenu }: { mobileMenu?: Snippet } = $props();
  let gistOpen = $state(false);
  const loader = $derived(validatedState.current.loader);
  const mcUrls = $derived(urls.current.mermaidChart({ medium: 'main_menu' }));
  const isNetlify = browser && window.location.host.includes('netlify');
  const repos = [
    { name: 'mermaid', title: 'Mermaid JS' },
    { name: 'mermaid-live-editor', title: 'Mermaid Live Editor' },
    { name: 'mermaid-cli', title: 'Mermaid CLI' }
  ];

  const itemClass = cn(
    menuItemClass,
    "w-full data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:[&_svg:not([class*='text-'])]:text-accent-foreground"
  );
</script>

{#snippet linkItem(Icon: Component, label: string, href: string, onSelect?: () => void)}
  <Menu.Item class={itemClass} {onSelect}>
    {#snippet child({ props })}
      <a {...props} {href} target="_blank" rel="noreferrer">
        <Icon />
        {label}
      </a>
    {/snippet}
  </Menu.Item>
{/snippet}

{#snippet actionItem(Icon: Component, label: string, onSelect: () => void, testId?: string)}
  <Menu.Item class={itemClass} data-testid={testId} {onSelect}>
    <Icon />
    {label}
  </Menu.Item>
{/snippet}

{#snippet mcLinkItem(Icon: Component, label: string, href: string, source: string)}
  <McWrapper
    side="right"
    labelPrefix="Opens a new tab in"
    sharesData={false}
    shouldCheckDiagramType={false}>
    {@render linkItem(Icon, label, href, () => logMermaidChartClick(source))}
  </McWrapper>
{/snippet}

<Menu.Root>
  <Menu.Trigger
    aria-label="Main menu"
    class="grid size-8 shrink-0 place-items-center rounded-md hover:bg-muted data-[state=open]:bg-muted"
    data-testid={TID.mainMenuButton}>
    <MenuIcon class="size-6" />
  </Menu.Trigger>
  <Menu.Portal>
    <Menu.Content
      aria-label="Main menu"
      align="start"
      collisionPadding={8}
      class={cn(menuSurfaceClass, 'grid grid-cols-1', mobileMenu ? 'w-72' : 'w-56')}
      sideOffset={8}>
      <h3 class={menuHeadingClass}>Diagram</h3>
      {@render linkItem(AddIcon, 'New', urls.current.new)}
      {@render linkItem(DuplicateIcon, 'Duplicate', urls.current.edit)}
      {@render actionItem(FileOpenIcon, 'Open MMD file', pickDiagramFile, TID.menuOpenFile)}
      {@render actionItem(LinkIcon, 'Open from Gist', () => (gistOpen = true))}

      <Menu.Separator class={menuSeparatorClass} />
      <h3 class={menuHeadingClass}>Resources</h3>
      {@render linkItem(MermaidTailIcon, 'Mermaid.js', env.docsUrl)}
      {@render linkItem(BookIcon, 'Documentation', `${env.docsUrl}/intro/`)}
      <Menu.Sub>
        <Menu.SubTrigger
          class={cn(
            itemClass,
            "data-[state=open]:bg-accent data-[state=open]:text-accent-foreground data-[state=open]:[&_svg:not([class*='text-'])]:text-accent-foreground"
          )}>
          <GithubIcon /> GitHub
          <Chevron class="ml-auto size-3.5" />
        </Menu.SubTrigger>
        <Menu.Portal>
          <Menu.SubContent
            aria-label="GitHub"
            escapeKeydownBehavior="close"
            side={mobileMenu ? 'bottom' : 'right'}
            align={mobileMenu ? 'end' : 'start'}
            sideOffset={mobileMenu ? 4 : 8}
            alignOffset={mobileMenu ? -88 : -5}
            collisionPadding={8}
            class={cn(menuSurfaceClass, 'w-44')}>
            {#each repos as repo (repo.name)}
              <Menu.Item class={itemClass}>
                {#snippet child({ props })}
                  <a
                    {...props}
                    href="https://github.com/mermaid-js/{repo.name}"
                    target="_blank"
                    rel="noreferrer">
                    {repo.title}
                  </a>
                {/snippet}
              </Menu.Item>
            {/each}
          </Menu.SubContent>
        </Menu.Portal>
      </Menu.Sub>
      {@render linkItem(CommunityIcon, 'Community', 'https://discord.gg/sKeNQX4Wtj')}
      {@render mcLinkItem(PluginIcon, 'Plugins', mcUrls.plugins, 'plugins')}

      <Menu.Separator class={menuSeparatorClass} />
      <Menu.CheckboxItem
        class={itemClass}
        closeOnSelect={false}
        checked={mode.current === 'dark'}
        onCheckedChange={(dark) => setMode(dark ? 'dark' : 'light')}>
        <ContrastIcon />
        Dark Mode
        <Switch class="pointer-events-none ml-auto" inert checked={mode.current === 'dark'} />
      </Menu.CheckboxItem>

      {#if env.isEnabledMermaidChartLinks}
        <Menu.Separator class={menuSeparatorClass} />
        {@render mcLinkItem(MermaidChartIcon, 'Try Mermaid AI', mcUrls.home, 'mermaidHome')}
      {/if}
      {@render mobileMenu?.()}
      {#if isNetlify}
        <Menu.Item>
          {#snippet child({ props })}
            <a
              {...props}
              class="p-2 text-center text-xs text-muted-foreground underline"
              href="https://netlify.com">
              This site is powered by Netlify
            </a>
          {/snippet}
        </Menu.Item>
      {/if}
    </Menu.Content>
  </Menu.Portal>
</Menu.Root>

<Dialog.Root bind:open={gistOpen}>
  <Dialog.Content class="max-w-md">
    <Dialog.Header>
      <Dialog.Title>Open from Gist</Dialog.Title>
      <Dialog.Description>
        Enter the URL of a GitHub Gist containing a Mermaid diagram.
      </Dialog.Description>
    </Dialog.Header>
    <form
      class="flex flex-col gap-3"
      method="get"
      action={window.location.pathname}
      data-sveltekit-reload
      onsubmit={() => logEvent('loadGist')}>
      <Input
        type="url"
        name="gist"
        aria-label="Gist URL"
        required
        placeholder="https://gist.github.com/…"
        value={loader?.type === 'gist' ? loader.config.url : ''} />
      <Dialog.Footer><Button type="submit">Load Gist</Button></Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>
