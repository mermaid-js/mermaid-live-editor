import { C } from '#lib/constants.js';
import { env, MCBaseURL } from '#lib/util/env.js';
import { getCheckoutUrl } from '#lib/util/util.js';
import dayjs from 'dayjs';
import duration from 'dayjs/plugin/duration';
import { persisted } from '../persist.svelte';

dayjs.extend(duration);

export type PromoVariant = 'product-hunt';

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
  variant?: PromoVariant;
}

const ONE_WEEK_MS = dayjs.duration(1, 'week').asMilliseconds();

const buildBannerUrl = (path: string, utmCampaign: string): string => {
  const params = new URLSearchParams({
    utm_campaign: utmCampaign,
    utm_medium: 'banner_ad',
    utm_source: C.utmSource
  });
  return `${MCBaseURL}${path}?${params.toString()}`;
};

// The active promotion that ends soonest wins, so a short campaign temporarily
// replaces the regular banner.
const promotions: Record<string, Promotion> = {
  'promo-api-ga': {
    // Pacific time: PST is UTC-8 for the whole campaign.
    endDate: new Date('2026-12-31T23:59:00-08:00'),
    hideDurationMs: ONE_WEEK_MS,
    items: [
      {
        cta: 'Get an API key',
        href: () => {
          const params = new URLSearchParams({
            utm_source: C.utmSource,
            utm_medium: 'banner_ad',
            utm_campaign: 'api_ga'
          });
          return `https://api.mermaid.ai/console?${params.toString()}`;
        },
        label: 'New: Mermaid API. Validate, render, generate, and repair diagrams in one call.'
      }
    ],
    startDate: new Date('2026-12-11T00:00:00-08:00')
  },
  'promo-api-product-hunt': {
    endDate: new Date('2026-12-11T00:00:00-08:00'),
    hideDurationMs: ONE_WEEK_MS,
    items: [
      {
        cta: 'Check it out',
        href: () => 'https://www.producthunt.com/products/mermaid-chart?launch=mermaid-api',
        label: 'Today’s the day: Mermaid API is live on Product Hunt.'
      }
    ],
    startDate: new Date('2026-12-10T00:01:00-08:00'),
    variant: 'product-hunt'
  },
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
    // Ends just after the API GA banner so API GA wins while both run.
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
  }
};

const hiddenPromotions = persisted<Record<string, number>>('hiddenPromotions', {});

export const dismissPromotion = (id?: string): void => {
  if (!id || !promotions[id]) {
    return;
  }
  hiddenPromotions.value = {
    ...hiddenPromotions.value,
    [id]: dayjs().add(promotions[id].hideDurationMs, 'millisecond').valueOf()
  };
};

export const getActivePromotion = (): (Promotion & { id: string }) | undefined => {
  if (!env.isEnabledMermaidChartLinks) {
    return;
  }

  const hidePromotionsUntil = hiddenPromotions.value;
  const now = dayjs();
  const promotionWithID = Object.entries(promotions)
    .filter(
      ([id, p]) =>
        dayjs(p.startDate).isBefore(now) &&
        dayjs(p.endDate).isAfter(now) &&
        (!hidePromotionsUntil[id] || dayjs(hidePromotionsUntil[id]).isBefore(now))
    )
    .sort(([, a], [, b]) => dayjs(b.endDate).diff(dayjs(a.endDate)))
    .pop();

  if (!promotionWithID) {
    return;
  }

  const [id, promotion] = promotionWithID;
  return { ...promotion, id };
};
