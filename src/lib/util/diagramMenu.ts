import { TID } from '#lib/constants.js';
import {
  copyPNG,
  downloadMMD,
  downloadPNG,
  downloadSVG,
  isClipboardAvailable
} from '#lib/util/export.js';
import { urls, validatedState } from '#lib/util/state.svelte.js';
import { copyToClipboard } from '#lib/util/util.js';
import type { Component } from 'svelte';
import CodeIcon from '~icons/custom/code';
import MMDFileIcon from '~icons/hugeicons/file-code';
import PNGFileIcon from '~icons/hugeicons/png-01';
import SVGFileIcon from '~icons/hugeicons/svg-01';
import CopyIcon from '~icons/material-symbols/content-copy-outline-rounded';
import LinkIcon from '~icons/material-symbols/link-rounded';
import MarkdownIcon from '~icons/material-symbols/markdown-outline-rounded';

export interface MenuItem {
  action: () => unknown;
  disabled?: boolean;
  event: string;
  hidden?: boolean;
  icon: Component;
  label: string;
  success?: string;
  testId: string;
}

export interface MenuGroup {
  heading?: string;
  items: MenuItem[];
}

// These read reactive state, so call them inside $derived.
const hasError = () => validatedState.current.error !== undefined;

export const copyGroup = (): MenuGroup => ({
  heading: 'Copy',
  items: [
    {
      action: copyPNG,
      disabled: hasError(),
      event: 'copyImage',
      hidden: !isClipboardAvailable(),
      icon: CopyIcon,
      label: 'Diagram Image',
      success: 'Diagram copied to clipboard',
      testId: TID.contextMenuCopyImage
    },
    {
      action: () => copyToClipboard(window.location.href),
      event: 'copyLink',
      icon: LinkIcon,
      label: 'Share Link',
      success: 'Share link copied to clipboard',
      testId: TID.contextMenuCopyLink
    },
    {
      action: () => copyToClipboard(validatedState.current.code),
      event: 'copyCode',
      icon: CodeIcon,
      label: 'Mermaid Code',
      success: 'Mermaid code copied to clipboard',
      testId: TID.contextMenuCopyCode
    },
    {
      action: () => copyToClipboard(urls.current.mdCode),
      event: 'copyMarkdown',
      hidden: !urls.current.mdCode,
      icon: MarkdownIcon,
      label: 'Markdown Image',
      success: 'Markdown copied to clipboard',
      testId: TID.contextMenuCopyMarkdown
    }
  ]
});

export const downloadGroup = (): MenuGroup => ({
  heading: 'Download',
  items: [
    {
      action: downloadPNG,
      disabled: hasError(),
      event: 'downloadPNG',
      icon: PNGFileIcon,
      label: 'PNG',
      testId: TID.contextMenuDownloadPNG
    },
    {
      action: downloadMMD,
      event: 'downloadMMD',
      icon: MMDFileIcon,
      label: 'MMD',
      testId: TID.contextMenuDownloadMMD
    },
    {
      action: downloadSVG,
      disabled: hasError(),
      event: 'downloadSVG',
      icon: SVGFileIcon,
      label: 'SVG',
      testId: TID.contextMenuDownloadSVG
    }
  ]
});
