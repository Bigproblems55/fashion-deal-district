export const subscriptionTiers = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond'] as const;
export const subscriptionDurations = ['3-days', '1-week', '30-days', '1-year'] as const;

export type SubscriptionTier = (typeof subscriptionTiers)[number];
export type SubscriptionDuration = (typeof subscriptionDurations)[number];
export type CampaignPlacement = 'primary' | 'search-sidebar' | 'search-top';

export const advertiserPlacementSpecs: Record<SubscriptionTier, { width: number; height: number; placement: string }> = {
  Bronze: { width: 728, height: 90, placement: 'Footer banner across shopping pages' },
  Silver: { width: 300, height: 250, placement: 'Search page advertisement' },
  Gold: { width: 970, height: 250, placement: 'Homepage banner advertisement' },
  Platinum: { width: 1200, height: 300, placement: 'Premium homepage and featured-brand placement' },
  Diamond: { width: 1200, height: 400, placement: 'Exclusive homepage banner advertisement' },
};

export const goldSearchSidebarSpec = {
  width: 300,
  height: 600,
  placement: 'Search page left side, below the search filters',
} as const;

export const platinumSearchTopSpec = {
  width: 970,
  height: 250,
  placement: 'Search page banner below the header',
} as const;

export const diamondSearchTopSpec = {
  width: 1200,
  height: 400,
  placement: 'Exclusive search page banner below the header',
} as const;

export function isCampaignPlacementAllowed(tier: SubscriptionTier, placement: CampaignPlacement) {
  return placement === 'primary'
    || (tier === 'Gold' && placement === 'search-sidebar')
    || ((tier === 'Platinum' || tier === 'Diamond') && placement === 'search-top');
}

export const subscriptionDurationLabels: Record<SubscriptionDuration, string> = {
  '3-days': '3 days',
  '1-week': '1 week',
  '30-days': '30 days',
  '1-year': '1 year',
};

export const subscriptionPrices: Record<SubscriptionTier, Record<SubscriptionDuration, number>> = {
  Bronze: { '3-days': 2, '1-week': 3, '30-days': 5, '1-year': 50 },
  Silver: { '3-days': 4, '1-week': 6, '30-days': 15, '1-year': 150 },
  Gold: { '3-days': 6, '1-week': 10, '30-days': 30, '1-year': 300 },
  Platinum: { '3-days': 6, '1-week': 15, '30-days': 50, '1-year': 500 },
  Diamond: { '3-days': 10, '1-week': 30, '30-days': 100, '1-year': 850 },
};

export const productAddonUnitPrices: Record<SubscriptionTier, number> = {
  Bronze: 25,
  Silver: 25,
  Gold: 25,
  Platinum: 20,
  Diamond: 15,
};

export function subscriptionEndDate(start: Date, duration: SubscriptionDuration) {
  const days: Record<SubscriptionDuration, number> = { '3-days': 3, '1-week': 7, '30-days': 30, '1-year': 365 };
  return new Date(start.getTime() + days[duration] * 24 * 60 * 60 * 1000);
}

export function isSubscriptionSelection(tier: string, duration: string): tier is SubscriptionTier {
  return subscriptionTiers.includes(tier as SubscriptionTier) && subscriptionDurations.includes(duration as SubscriptionDuration);
}
