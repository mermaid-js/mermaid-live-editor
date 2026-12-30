import { browser } from '$app/env';
import { C } from '#lib/constants.js';
import type { track as PlausibleTrack } from '@plausible-analytics/tracker';
import { env } from './env';

let plausibleTrack: typeof PlausibleTrack | undefined;

export const initAnalytics = async (): Promise<void> => {
  if (!env.analyticsUrl || !browser || plausibleTrack) {
    return;
  }

  try {
    const { init, track } = await import('@plausible-analytics/tracker');
    init({
      autoCapturePageviews: false,
      domain: env.domain,
      // All tracked stats are public and available at https://p.mermaid.live/mermaid.live
      endpoint: `${env.analyticsUrl.replace(/\/$/, '')}/api/event`,
      hashBasedRouting: false
    });
    plausibleTrack = track;
  } catch (error) {
    console.log(error);
    console.info('Analytics blocked ;)');
  }
};

export const trackPageview = (): void => {
  plausibleTrack?.('pageview', { url: getAnalyticsSafeUrl() });
};

/**
 * Build the current page URL for analytics tracking.
 * Includes origin, pathname, and search (for UTM params),
 * but never the hash (which contains diagram data).
 */
export const getAnalyticsSafeUrl = (): string => {
  const { origin, pathname, search } = window.location;
  // Filter raw segments (not URLSearchParams) to keep the other params' encoding intact.
  const params = search
    .slice(1)
    .split('&')
    .filter((param) => param && param.split('=')[0] !== C.livePreviewParam);
  return origin + pathname + (params.length > 0 ? `?${params.join('&')}` : '');
};

export const countLines = (code: string): number => {
  return (code.match(/\n/g)?.length ?? 0) + 1;
};

export const saveStatistics = ({
  code,
  renderTime,
  isRough,
  diagramType
}: {
  code: string;
  renderTime: number;
  isRough: boolean;
  diagramType?: string;
}): void => {
  if (!diagramType) {
    return;
  }
  const length = countLines(code);
  const lengthBucket = getBucket(length);
  const renderTimeMsBucket = getBucket(renderTime);
  logEvent('render', { diagramType, isRough, lengthBucket, renderTimeMsBucket });
};

const getBucket = (length: number): string => {
  const buckets = [
    [10, '0-10'],
    [25, '10-25'],
    [50, '25-50'],
    [100, '50-100'],
    [200, '100-200'],
    [500, '200-500'],
    [700, '500-700'],
    [1000, '700-1000'],
    [1500, '1000-1500'],
    [2500, '1500-2500'],
    [4500, '2500-4500'],
    [7000, '4500-7000'],
    [10_000, '7000-10000']
  ] as const;

  for (const [threshold, label] of buckets) {
    if (length < threshold) {
      return label;
    }
  }

  return '10000+';
};

const minutesToMilliSeconds = (minutes: number): number => {
  return minutes * 60_000;
};

const noDelay = 0;
const defaultDelay = minutesToMilliSeconds(1);
const delaysPerEvent = {
  bannerClick: noDelay,
  bannerClose: noDelay,
  chooseEditor: noDelay,
  contextMenu: defaultDelay,
  copyClipboard: defaultDelay,
  copyMarkdown: defaultDelay,
  download: defaultDelay,
  exportMenu: defaultDelay,
  history: defaultDelay,
  loadFile: defaultDelay,
  loadGist: defaultDelay,
  loadSampleDiagram: defaultDelay,
  mermaidChartClick: noDelay,
  migration: defaultDelay,
  mobileViewToggle: defaultDelay,
  pwaInstalled: defaultDelay,
  render: minutesToMilliSeconds(5),
  renderDiagram: defaultDelay,
  themeChange: defaultDelay,
  version: defaultDelay
} as const;
export type AnalyticsEvent = keyof typeof delaysPerEvent;
const timeouts: Map<string, number> = new Map<string, number>();
// manual debounce to reduce the number of events sent to analytics
export const logEvent = (
  name: AnalyticsEvent,
  data?: Record<string, string | number | boolean>
): void => {
  if (browser && window.location.hostname === 'localhost') {
    console.log('[plausible]', name, data);
  }
  if (!plausibleTrack) {
    return;
  }
  const key = data ? JSON.stringify({ data, name }) : name;
  if (timeouts.has(key)) {
    clearTimeout(timeouts.get(key));
  } else {
    plausibleTrack(name, { props: data, url: getAnalyticsSafeUrl() });
  }
  timeouts.set(
    key,
    window.setTimeout(() => timeouts.delete(key), delaysPerEvent[name])
  );
};

export const logMermaidChartClick = (source: string): void => {
  logEvent('mermaidChartClick', { source });
};
