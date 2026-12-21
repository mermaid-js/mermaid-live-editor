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
  const { setMode } = await import('mode-watcher');
  setMode('light');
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

  it('rotates the four 2027 sign-up banners with no end date', async () => {
    const promo = await activeAt('2026-12-21T12:00:00-08:00');
    expect(promo?.id).toBe('promo-2027');
    expect(promo?.variant).toBeUndefined();
    expect(promo?.endDate).toBeUndefined();
    expect(
      promo?.items.map((item) => ({
        campaign: item.campaign,
        cta: item.cta,
        href: item.href(),
        label: item.label
      }))
    ).toEqual([
      {
        campaign: 'visual_editor_2027',
        cta: 'Try now',
        href: 'https://mermaid.ai/app/sign-up?utm_source=mermaid_live_editor&utm_medium=banner_ad&utm_campaign=visual_editor_2027&darkMode=false',
        label: "Customize your layout and design in Mermaid's visual editor!"
      },
      {
        campaign: 'team_collaboration_2027',
        cta: 'Try now',
        href: 'https://mermaid.ai/app/sign-up?utm_source=mermaid_live_editor&utm_medium=banner_ad&utm_campaign=team_collaboration_2027&darkMode=false',
        label: 'Diagram live with teammates in Mermaid'
      },
      {
        campaign: 'aibundle_2027',
        cta: 'Try now',
        href: 'https://mermaid.ai/app/sign-up?utm_source=mermaid_live_editor&utm_medium=banner_ad&utm_campaign=aibundle_2027&darkMode=false',
        label: 'Replace ChatGPT Pro, Mermaid.live, and Lucid Chart with Mermaid'
      },
      {
        campaign: 'flow_2027',
        cta: 'Try Mermaid Flow',
        href: 'https://mermaid.ai/app/sign-up?utm_source=mermaid_live_editor&utm_medium=banner_ad&utm_campaign=flow_2027&darkMode=false&redirect=%2Fflow%2Fnew',
        label: 'AI workflows you can read, review, and run.'
      }
    ]);

    expect(await activeIdAt('2030-01-01T00:00:00Z')).toBe('promo-2027');
  });

  it('hides the dismissed rotation for hideDurationMs and restores it afterwards', async () => {
    const promo = await loadAt('2026-12-21T12:00:00-08:00');
    promo.dismissPromotion('promo-2027');

    expect(promo.getActivePromotion()).toBeUndefined();
    expect(await activeIdAt('2026-12-27T12:00:00-08:00')).toBeUndefined();
    expect(await activeIdAt('2026-12-28T12:00:01-08:00')).toBe('promo-2027');
  });
});
