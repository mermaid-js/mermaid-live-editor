import { TID } from '#lib/constants.js';
import { describeDiagram } from '#lib/util/diagramTypes.js';
import {
  copyPNG,
  downloadMMD,
  downloadPNG,
  downloadSVG,
  isClipboardAvailable,
  type ImageSize
} from '#lib/util/export.js';
import { notify } from '#lib/util/notify.js';
import { logEvent } from '#lib/util/stats.js';
import { urls, validatedState } from '#lib/util/state.svelte.js';
import { copyToClipboard } from '#lib/util/util.js';
import type { Component } from 'svelte';
import CodeIcon from '~icons/custom/code';
import MMDFileIcon from '~icons/material-symbols/code-blocks-outline-rounded';
import CopyIcon from '~icons/material-symbols/content-copy-outline-rounded';
import PNGFileIcon from '~icons/material-symbols/file-png-outline-rounded';
import LinkIcon from '~icons/material-symbols/link-rounded';
import MarkdownIcon from '~icons/material-symbols/markdown-outline-rounded';
import SVGFileIcon from '~icons/material-symbols/polyline-outline-rounded';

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

export const runMenuItem = async (
  item: MenuItem,
  source: 'contextMenu' | 'exportMenu'
): Promise<boolean> => {
  try {
    await item.action();
    logEvent(source, { action: item.event });
    if (item.success) notify(item.success);
    return true;
  } catch (error) {
    console.error(error);
    notify('Something went wrong');
    return false;
  }
};

export const isInvalidImageSize = (imageSize?: ImageSize): boolean =>
  imageSize !== undefined &&
  imageSize.mode !== 'auto' &&
  (!Number.isInteger(imageSize.size) || imageSize.size < 3 || imageSize.size > 10_000);

// These read reactive state, so call them inside $derived.
const hasError = () => validatedState.current.error !== undefined;
const supportsExternal = () =>
  describeDiagram(validatedState.current.diagramType)?.externalServices !== false;

export const copyGroup = (imageSize?: ImageSize): MenuGroup => ({
  heading: 'Copy',
  items: [
    {
      action: () => copyPNG(imageSize),
      disabled: hasError() || isInvalidImageSize(imageSize),
      event: 'copyImage',
      hidden: !isClipboardAvailable(),
      icon: CopyIcon,
      label: 'Diagram Image',
      success: 'Diagram copied to clipboard',
      testId: TID.contextMenuCopyImage
    },
    {
      action: () => copyToClipboard(urls.current.edit),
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
      disabled: !supportsExternal(),
      event: 'copyMarkdown',
      hidden: !urls.current.mdCode,
      icon: MarkdownIcon,
      label: 'Markdown Image',
      success: 'Markdown copied to clipboard',
      testId: TID.contextMenuCopyMarkdown
    }
  ]
});

export const downloadGroup = (imageSize?: ImageSize): MenuGroup => ({
  heading: 'Download',
  items: [
    {
      action: () => downloadPNG(imageSize),
      disabled: hasError() || isInvalidImageSize(imageSize),
      event: 'downloadPNG',
      icon: PNGFileIcon,
      label: 'PNG',
      testId: TID.contextMenuDownloadPNG
    },
    {
      action: downloadSVG,
      disabled: hasError(),
      event: 'downloadSVG',
      icon: SVGFileIcon,
      label: 'SVG',
      testId: TID.contextMenuDownloadSVG
    },
    {
      action: downloadMMD,
      event: 'downloadMMD',
      icon: MMDFileIcon,
      label: 'MMD',
      testId: TID.contextMenuDownloadMMD
    }
  ]
});
