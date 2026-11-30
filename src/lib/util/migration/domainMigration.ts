import { C } from '#lib/constants.js';
import { env } from '#lib/util/env.js';

const mermaidAiDomain = 'mermaid.ai';
const mermaidJsOrgDomain = 'mermaid.js.org';
const mermaidLiveDomain = 'mermaid.live';
const netlifyPreviewDomain = 'netlify.app';
const mermaidReferrerDomains = [mermaidAiDomain, mermaidJsOrgDomain, mermaidLiveDomain] as const;

/** Checks whether `hostname` equals `domain` or is a subdomain of it. */
export const matchesDomain = (hostname: string, domain: string): boolean =>
  hostname === domain || hostname.endsWith(`.${domain}`);

/**
 * Check if we're on mermaid.ai
 */
export const isOnMermaidAI = (): boolean =>
  matchesDomain(window.location.hostname, mermaidAiDomain);

/**
 * Check if we're on mermaid.live
 */
export const isOnMermaidLive = (): boolean =>
  matchesDomain(window.location.hostname, mermaidLiveDomain);

/**
 * Check if we're on a Netlify preview/staging deploy (*.netlify.app).
 */
const isOnNetlifyPreview = (): boolean => {
  return window.location.hostname.endsWith(`.${netlifyPreviewDomain}`);
};

/** Returns the UTM source for the current host (`ai_live_editor` on mermaid.ai, else `mermaid_live_editor`). */
export const getUTMSource = (): string =>
  typeof window !== 'undefined' && isOnMermaidAI() ? C.aiLiveEditor : C.utmSource;

/**
 * Check if the current URL has pako data (diagram content from a shared link).
 */
const hasPakoData = (): boolean => {
  const hash = window.location.hash;
  return (
    hash.includes('pako:') || hash.includes('base64:') || (hash.length > 10 && hash.startsWith('#'))
  );
};

/**
 * Check if the user arrived from a known Mermaid domain (mermaid.ai, mermaid.js.org, or mermaid.live).
 */
const isReferredFromMermaid = (): boolean => {
  try {
    const referrer = document.referrer;
    if (!referrer) return false;
    const hostname = new URL(referrer).hostname;
    return mermaidReferrerDomains.some((domain) => matchesDomain(hostname, domain));
  } catch {
    return false;
  }
};

/**
 * Check if the editor chooser modal should be shown.
 * Shows for new users who haven't dismissed it and aren't viewing a shared link.
 * Can be forced open for QA via the `?editorChooser=1` query flag, which bypasses
 * the hostname and dismissed checks.
 */
export const shouldShowEditorChooser = (): boolean => {
  if (!env.isEnabledMermaidChartLinks) return false;
  if (new URLSearchParams(window.location.search).get('editorChooser') === '1') return true;
  if (!isOnMermaidAI() && !isOnMermaidLive() && !isOnNetlifyPreview()) return false;
  if (window.localStorage.getItem(C.editorChooserDismissedKey) === 'true') return false;
  if (hasPakoData()) return false;
  if (isReferredFromMermaid()) return false;
  return true;
};

/**
 * Dismiss the editor chooser modal permanently
 */
export const dismissEditorChooser = (): void => {
  window.localStorage.setItem(C.editorChooserDismissedKey, 'true');
};
