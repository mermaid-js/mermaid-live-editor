<script lang="ts">
  import McWrapper from '#lib/components/McWrapper.svelte';
  import { Button } from '#lib/components/ui/button/index.js';
  import * as Dialog from '#lib/components/ui/dialog/index.js';
  import { Input } from '#lib/components/ui/input/index.js';
  import {
    menuHeadingClass,
    menuItemClass,
    menuSeparatorClass,
    menuSurfaceClass
  } from '#lib/components/ui/menuStyles.js';
  import { DropdownMenu as Menu } from 'bits-ui';
  import { Switch } from '#lib/components/ui/switch/index.js';
  import { TID } from '#lib/constants.js';
  import { pickDiagramFile } from '#lib/util/diagramFile.js';
  import { env } from '#lib/util/env.js';
  import { urls, validatedState } from '#lib/util/state.svelte.js';
  import { logEvent, logMermaidChartClick } from '#lib/util/stats.js';
  import { cn } from '#lib/utils.js';
  import Chevron from 'lucide-svelte/icons/chevron-right';
  import { mode, setMode } from 'mode-watcher';
  import type { Component, Snippet } from 'svelte';
  import GithubIcon from '~icons/mdi/github';
  import LinkIcon from '~icons/material-symbols/link-rounded';
  import MermaidTailIcon from '~icons/custom/mermaid-tail';
  import AddIcon from '~icons/material-symbols/add-2-rounded';
  import BookIcon from '~icons/material-symbols/book-2-outline-rounded';
  import DuplicateIcon from '~icons/material-symbols/content-copy-outline-rounded';
  import ContrastIcon from '~icons/material-symbols/contrast';
  import PluginIcon from '~icons/material-symbols/electrical-services-rounded';
  import FileOpenIcon from '~icons/material-symbols/file-open-outline-rounded';
  import MenuIcon from '~icons/material-symbols/menu-rounded';
  import CommunityIcon from '~icons/material-symbols/person-play-outline-rounded';
  import MermaidChartIcon from './MermaidChartIcon.svelte';

  let { mobileMenu }: { mobileMenu?: Snippet } = $props();
  let gistOpen = $state(false);
  const loader = $derived(validatedState.current.loader);
  const repos = [
    { title: 'Mermaid JS', name: 'mermaid' },
    { title: 'Mermaid Live Editor', name: 'mermaid-live-editor' },
    { title: 'Mermaid CLI', name: 'mermaid-cli' }
  ];

  interface MenuItem {
    label: string;
    icon: Component;
    /** Link target; action items have none and run `onclick` instead. */
    href?: string;
    heading?: string;
    onclick?: () => void;
    sharesData?: boolean;
    checkDiagramType?: boolean;
    isSectionStart?: boolean;
    testId?: string;
    renderer: Snippet<[Omit<MenuItem, 'renderer'>]>;
  }

  const itemClass = cn(
    menuItemClass,
    "w-full data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:[&_svg:not([class*='text-'])]:text-accent-foreground"
  );

  const menuItems: MenuItem[] = $derived([
    { heading: 'Diagram', href: urls.current.new, icon: AddIcon, label: 'New', renderer: menuItem },
    { href: window.location.href, icon: DuplicateIcon, label: 'Duplicate', renderer: menuItem },
    {
      icon: FileOpenIcon,
      label: 'Open MMD file',
      onclick: pickDiagramFile,
      renderer: actionMenuItem,
      testId: TID.menuOpenFile
    },
    {
      icon: LinkIcon,
      label: 'Open from Gist',
      onclick: () => {
        gistOpen = true;
      },
      renderer: actionMenuItem
    },
    {
      heading: 'Resources',
      href: env.docsUrl,
      icon: MermaidTailIcon,
      label: 'Mermaid.js',
      renderer: menuItem
    },
    {
      href: `${env.docsUrl}/intro/`,
      icon: BookIcon,
      label: 'Documentation',
      renderer: menuItem
    },
    { icon: GithubIcon, label: 'GitHub', renderer: githubMenu },
    {
      href: 'https://discord.gg/sKeNQX4Wtj',
      icon: CommunityIcon,
      label: 'Community',
      renderer: menuItem
    },
    {
      checkDiagramType: false,
      href: urls.current.mermaidChart({ medium: 'main_menu' }).plugins,
      icon: PluginIcon,
      label: 'Plugins',
      onclick: () => logMermaidChartClick('plugins'),
      renderer: mcMenuItem,
      sharesData: false
    },
    {
      icon: ContrastIcon,
      isSectionStart: true,
      label: 'Dark Mode',
      renderer: darkModeMenuItem
    },
    {
      checkDiagramType: false,
      href: urls.current.mermaidChart({ medium: 'main_menu' }).home,
      icon: MermaidChartIcon,
      isSectionStart: env.isEnabledMermaidChartLinks,
      label: 'Mermaid',
      onclick: () => logMermaidChartClick('mermaidHome'),
      renderer: mcMenuItem,
      sharesData: false
    }
  ]);
</script>

{#snippet menuItem(options: Omit<MenuItem, 'renderer'>)}
  <Menu.Item class={itemClass} onSelect={options.onclick}>
    {#snippet child({ props })}
      <a {...props} href={options.href} target="_blank">
        <options.icon />
        {options.label}
      </a>
    {/snippet}
  </Menu.Item>
{/snippet}

{#snippet actionMenuItem(options: Omit<MenuItem, 'renderer'>)}
  <Menu.Item class={itemClass} data-testid={options.testId} onSelect={options.onclick}>
    <options.icon />
    {options.label}
  </Menu.Item>
{/snippet}

{#snippet mcMenuItem(item: Omit<MenuItem, 'renderer'>)}
  <McWrapper
    side="right"
    labelPrefix={item.sharesData === false ? 'Opens a new tab in' : undefined}
    sharesData={item.sharesData}
    shouldCheckDiagramType={item.checkDiagramType}>
    {@render menuItem(item)}
  </McWrapper>
{/snippet}

{#snippet darkModeMenuItem()}
  <Menu.CheckboxItem
    class={itemClass}
    closeOnSelect={false}
    checked={mode.current === 'dark'}
    onCheckedChange={(dark) => setMode(dark ? 'dark' : 'light')}>
    <ContrastIcon />
    Dark Mode
    <Switch class="pointer-events-none ml-auto" inert checked={mode.current === 'dark'} />
  </Menu.CheckboxItem>
{/snippet}

{#snippet githubMenu()}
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
        class={cn(menuSurfaceClass, 'max-h-[var(--bits-menu-content-available-height)] w-44')}>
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
{/snippet}

<Menu.Root>
  <Menu.Trigger
    aria-label="Main menu"
    class="grid size-8 shrink-0 place-items-center rounded-md hover:bg-muted"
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
      {#each menuItems as { renderer, ...item }, index (item.label)}
        {#if index > 0 && (item.heading || item.isSectionStart)}
          <Menu.Separator class={menuSeparatorClass} />
        {/if}
        {#if item.heading}
          <h3 class={menuHeadingClass}>{item.heading}</h3>
        {/if}
        {@render renderer(item)}
      {/each}
      {@render mobileMenu?.()}
      {#if window.location.host.includes('netlify')}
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
