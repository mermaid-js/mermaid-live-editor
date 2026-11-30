import { env, MCBaseURL } from '#lib/util/env.js';
import { getUTMSource } from '#lib/util/migration/domainMigration.js';
import { getCheckoutUrl, getFlowSignUpUrl } from '#lib/util/util.js';
import { persisted } from '../persist.svelte';

export interface PromoItem {
  cta: string;
  href: () => string;
  label: string;
}

export interface Promotion {
  endDate: Date;
  hideDurationMs: number;
  items: readonly PromoItem[];
  startDate: Date;
}

const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const buildBannerUrl = (path: string, utmCampaign: string): string => {
  const params = new URLSearchParams({
    utm_campaign: utmCampaign,
    utm_medium: 'banner_ad',
    utm_source: getUTMSource()
  });
  return `${MCBaseURL}${path}?${params.toString()}`;
};

// The active promotion that ends soonest wins, so a short campaign temporarily
// replaces the regular banner.
const promotions: Record<string, Promotion> = {
  'promo-april-2025': {
    endDate: new Date('2028-12-31'),
    hideDurationMs: ONE_WEEK_MS,
    items: [
      {
        cta: 'Try now',
        href: () => buildBannerUrl('/mermaid-ai', 'aibundle'),
        label: 'Replace ChatGPT Pro, Mermaid.live, and Lucid Chart with Mermaid Chart'
      },
      {
        cta: 'Try now',
        href: () => buildBannerUrl('/landing', 'team_collaboration'),
        label: 'Diagram live with teammates in Mermaid Chart'
      },
      {
        cta: 'Try now',
        href: () => buildBannerUrl('/whiteboard', 'visual_editor'),
        label: 'Customize your layout and design in Mermaid Chart’s visual editor!'
      }
    ],
    startDate: new Date('2025-04-01')
  },
  'promo-js-2026': {
    // Ends just after the Flow banner so Flow wins while both run.
    endDate: new Date('2027-01-01T00:00:00-08:00'),
    hideDurationMs: ONE_WEEK_MS,
    items: [
      {
        cta: 'Get started',
        href: () => getCheckoutUrl({ utmCampaign: 'oss_coupon', utmMedium: 'banner_ad' }),
        label: 'Try Mermaid Advanced Editor — OSS users get 10% off with code JS26'
      }
    ],
    startDate: new Date('2026-01-01')
  },
  'promo-november-flow': {
    // Pacific time: PST is UTC-8 for the whole campaign.
    endDate: new Date('2026-12-31T23:59:00-08:00'),
    hideDurationMs: ONE_WEEK_MS,
    items: [
      {
        cta: 'Try Mermaid Flow',
        href: () => getFlowSignUpUrl({ utmCampaign: 'november_flow', utmMedium: 'banner_ad' }),
        label: 'AI workflows you can read, review, and run.'
      }
    ],
    startDate: new Date('2026-11-19T00:01:00-08:00')
  }
};

const hiddenPromotions = persisted<Record<string, number>>('hiddenPromotions', {});

export const dismissPromotion = (id?: string): void => {
  if (!id || !promotions[id]) {
    return;
  }
  hiddenPromotions.value = {
    ...hiddenPromotions.value,
    [id]: Date.now() + promotions[id].hideDurationMs
  };
};

export const getActivePromotion = (): (Promotion & { id: string }) | undefined => {
  if (!env.isEnabledMermaidChartLinks) {
    return;
  }

  const hidePromotionsUntil = hiddenPromotions.value;
  const now = Date.now();
  const promotionWithID = Object.entries(promotions)
    .filter(
      ([id, p]) =>
        p.startDate.getTime() < now &&
        p.endDate.getTime() > now &&
        (!hidePromotionsUntil[id] || hidePromotionsUntil[id] < now)
    )
    .sort(([, a], [, b]) => b.endDate.getTime() - a.endDate.getTime())
    .pop();

  if (!promotionWithID) {
    return;
  }

  const [id, promotion] = promotionWithID;
  return { ...promotion, id };
};
