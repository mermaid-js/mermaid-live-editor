import { env } from '#lib/util/env.js';
import { getFlowSignUpUrl, getSignUpUrl } from '#lib/util/util.js';
import dayjs from 'dayjs';
import duration from 'dayjs/plugin/duration';
import { persisted } from '../persist.svelte';

dayjs.extend(duration);

export type PromoVariant = 'product-hunt';

export interface PromoItem {
  campaign?: string;
  cta: string;
  href: () => string;
  label: string;
}

export interface Promotion {
  endDate?: Date;
  hideDurationMs: number;
  items: readonly PromoItem[];
  startDate?: Date;
  variant?: PromoVariant;
}

const ONE_WEEK_MS = dayjs.duration(1, 'week').asMilliseconds();

// The active promotion that ends soonest wins, so a short campaign temporarily
// replaces the regular banner.
const promotions: Record<string, Promotion> = {
  'promo-2027': {
    hideDurationMs: ONE_WEEK_MS,
    items: [
      {
        campaign: 'visual_editor_2027',
        cta: 'Try now',
        href: () => getSignUpUrl({ utmCampaign: 'visual_editor_2027', utmMedium: 'banner_ad' }),
        label: "Customize your layout and design in Mermaid's visual editor!"
      },
      {
        campaign: 'team_collaboration_2027',
        cta: 'Try now',
        href: () =>
          getSignUpUrl({ utmCampaign: 'team_collaboration_2027', utmMedium: 'banner_ad' }),
        label: 'Diagram live with teammates in Mermaid'
      },
      {
        campaign: 'aibundle_2027',
        cta: 'Try now',
        href: () => getSignUpUrl({ utmCampaign: 'aibundle_2027', utmMedium: 'banner_ad' }),
        label: 'Replace ChatGPT Pro, Mermaid.live, and Lucid Chart with Mermaid'
      },
      {
        campaign: 'flow_2027',
        cta: 'Try Mermaid Flow',
        href: () => getFlowSignUpUrl({ utmCampaign: 'flow_2027', utmMedium: 'banner_ad' }),
        label: 'AI workflows you can read, review, and run.'
      }
    ]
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

const endTimestamp = (promotion: Promotion): number =>
  promotion.endDate ? dayjs(promotion.endDate).valueOf() : Number.POSITIVE_INFINITY;

export const getActivePromotion = (): (Promotion & { id: string }) | undefined => {
  if (!env.isEnabledMermaidChartLinks) {
    return;
  }

  const hidePromotionsUntil = hiddenPromotions.value;
  const now = dayjs();
  const promotionWithID = Object.entries(promotions)
    .filter(
      ([id, p]) =>
        (!p.startDate || dayjs(p.startDate).isBefore(now)) &&
        (!p.endDate || dayjs(p.endDate).isAfter(now)) &&
        (!hidePromotionsUntil[id] || dayjs(hidePromotionsUntil[id]).isBefore(now))
    )
    .sort(([, a], [, b]) => endTimestamp(b) - endTimestamp(a))
    .pop();

  if (!promotionWithID) {
    return;
  }

  const [id, promotion] = promotionWithID;
  return { ...promotion, id };
};
