import { subscriptionTiers } from './advertiser-subscriptions';

export type AnalyticsAccessLevel = 'bronze' | 'silver' | 'full';

// The dashboard query supplies only active, unexpired subscriptions.
export function advertisingReports(
  subscriptions: { tier: string; endsAt: Date | null }[],
  admin = false,
) {
  const activeTiers = subscriptionTiers.filter((tier) =>
    subscriptions.some((row) => row.tier.toLowerCase() === tier.toLowerCase()),
  );
  // A recent purchase of a lower tier must not change the reported package.
  const currentPackage = activeTiers.at(-1) ?? 'Free';
  const packageEndsAt = subscriptions
    .filter((row) => row.tier.toLowerCase() === currentPackage.toLowerCase())
    .reduce<Date | null>(
      (latest, row) =>
        row.endsAt && (!latest || row.endsAt > latest) ? row.endsAt : latest,
      null,
    );
  const accessLevel: AnalyticsAccessLevel =
    admin || ['Gold', 'Platinum', 'Diamond'].includes(currentPackage)
      ? 'full'
      : currentPackage === 'Silver'
        ? 'silver'
        : 'bronze';
  return { activeTiers, currentPackage, packageEndsAt, accessLevel };
}
