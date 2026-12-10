import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('#lib/util/env.js', async (importOriginal) => {
  const original = await importOriginal<typeof import('#lib/util/env.js')>();
  return {
    ...original,
    MCBaseURL: 'https://mermaid.ai',
    env: { ...original.env, isEnabledMermaidChartLinks: true }
  };
});

const loadAt = async (now: string) => {
  vi.setSystemTime(new Date(now));
  vi.resetModules();
  return await import('./promo.svelte');
};

const activeAt = async (now: string) => (await loadAt(now)).getActivePromotion();
const activeIdAt = async (now: string) => (await activeAt(now))?.id;

describe('promotion scheduling and dismissal', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the API Product Hunt banner on December 10th PT', async () => {
    const promo = await activeAt('2026-12-10T12:00:00-08:00');
    expect(promo?.id).toBe('promo-api-product-hunt');
    expect(promo?.variant).toBe('product-hunt');
    expect(promo?.items[0].href()).toBe(
      'https://www.producthunt.com/products/mermaid-chart?launch=mermaid-api'
    );
  });

  it('switches to the API GA banner from December 11th to December 31st PT', async () => {
    const promo = await activeAt('2026-12-11T00:00:01-08:00');
    expect(promo?.id).toBe('promo-api-ga');
    expect(promo?.variant).toBeUndefined();
    expect(promo?.items[0].href()).toBe(
      'https://api.mermaid.ai/console?utm_source=mermaid_live_editor&utm_medium=banner_ad&utm_campaign=api_ga'
    );
    expect(await activeIdAt('2026-12-31T23:58:59-08:00')).toBe('promo-api-ga');
  });

  it('falls back to the regular banner once campaigns are over', async () => {
    expect(await activeIdAt('2027-01-01T00:00:01-08:00')).toBe('promo-april-2025');
    expect(await activeIdAt('2029-01-01T00:00:00Z')).toBeUndefined();
  });

  it('shows JS26 while the API GA banner is dismissed and restores it after hideDurationMs', async () => {
    const promo = await loadAt('2026-12-12T12:00:00-08:00');
    promo.dismissPromotion('promo-api-ga');

    expect(promo.getActivePromotion()?.id).toBe('promo-js-2026');
    expect(await activeIdAt('2026-12-18T12:00:00-08:00')).toBe('promo-js-2026');
    expect(await activeIdAt('2026-12-19T12:00:01-08:00')).toBe('promo-api-ga');
  });
});
