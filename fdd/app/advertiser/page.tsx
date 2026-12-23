import { advertisingReports } from '@/lib/advertising-reports';
import CampaignPerformance from './campaign-performance';
import type { Metadata } from 'next';
import { TrendingUp } from 'lucide-react';
import { auth } from '@/auth';
import { prisma } from '@/db/prisma';
import { getAnalyticsDashboard, type AnalyticsPeriod } from '@/lib/analytics';
import { formatCurrency } from '@/lib/utils';
import AnalyticsDashboard from '@/components/analytics-dashboard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import MonthlyBudgetForm from './monthly-budget-form';
import TakeDownAd from './take-down-ad';
import CampaignManager from './campaign-manager';
import ProductAddonManager from './product-addon-manager';
import ProductAddonSubmissionManager from './product-addon-submission-manager';
import { advertiserPlacementSpecs, diamondSearchTopSpec, goldSearchSidebarSpec, platinumSearchTopSpec, type CampaignPlacement, type SubscriptionTier } from '@/lib/advertiser-subscriptions';

export const metadata: Metadata = { title: 'Advertiser Dashboard' };

export default async function AdvertiserDashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await auth();
  const userId = session!.user.id!;
  const params = await searchParams;
  const requested = params.period;
  const period: AnalyticsPeriod = requested === 'day' || requested === 'week' ? requested : 'month';
  const [advertiser, analytics, subscriptions, campaigns, sponsoredProduct, diamondProduct, addonPurchases, addonSubmissions] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { username: true, company: true, advertisingBudget: true, fulfillmentWebhookUrl: true, fulfillmentWebhookSecret: true, stripeConnectAccountId: true, paypalPayoutEmail: true } }),
    getAnalyticsDashboard(period, undefined, 'advertiser'),
    prisma.advertiserSubscription.findMany({
      where: { userId, status: 'active', endsAt: { gt: new Date() } },
      select: { tier: true, createdAt: true, endsAt: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.advertiserCampaign.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } }),
    prisma.sponsoredProduct.findUnique({ where: { userId_tier: { userId, tier: 'Platinum' } } }),
    prisma.diamondProductSubmission.findUnique({ where: { userId } }),
    prisma.advertiserProductAddonPurchase.findMany({
      where: { userId, status: 'paid' },
      select: { tier: true, remainingSlugQuantity: true, remainingClickThroughQuantity: true },
    }).catch((error) => {
      console.warn('Product add-on balances are temporarily unavailable:', error instanceof Error ? error.message : error);
      return [];
    }),
    prisma.advertiserProductAddonSubmission.findMany({
      where: { userId },
      select: { id: true, productId: true, imageUrl: true, price: true, frame: true, tier: true, type: true, productName: true, status: true, denialReason: true, requestedSlug: true, targetUrl: true },
      orderBy: { createdAt: 'desc' },
    }).catch(() => []),
  ]);
  const { activeTiers, currentPackage, packageEndsAt, accessLevel } =
    advertisingReports(subscriptions, session?.user.role === 'admin');
  const inactiveAds = [
    ...campaigns.map(ad => ({ ...ad, kind: 'banner' as const, name: ad.tier + ' · ' + ad.placement })),
    ...(sponsoredProduct ? [{ ...sponsoredProduct, kind: 'sponsored' as const, name: sponsoredProduct.productName }] : []),
    ...(diamondProduct ? [{ ...diamondProduct, tier: 'Diamond', kind: 'diamond' as const, name: diamondProduct.productName }] : []),
  ].filter(ad => ad.status === 'approved' && !activeTiers.some(tier => tier === ad.tier));
  const campaignSpecs = activeTiers.flatMap((value): Array<{
    tier: SubscriptionTier;
    placementSlot: CampaignPlacement;
    width: number;
    height: number;
    placement: string;
  }> => {
    const tier = value as SubscriptionTier;
    const primary = { tier, placementSlot: 'primary' as const, ...advertiserPlacementSpecs[tier] };
    if (tier === 'Gold') return [primary, { tier, placementSlot: 'search-sidebar', ...goldSearchSidebarSpec }];
    if (tier === 'Platinum') return [primary, { tier, placementSlot: 'search-top', ...platinumSearchTopSpec }];
    if (tier === 'Diamond') return [primary, { tier, placementSlot: 'search-top', ...diamondSearchTopSpec }];
    return [primary];
  });
  const addonBalances = activeTiers.map((tier) => ({
    tier,
    slug: addonPurchases.filter((purchase) => purchase.tier.toLowerCase() === tier.toLowerCase()).reduce((total, purchase) => total + purchase.remainingSlugQuantity, 0),
    clickThrough: addonPurchases.filter((purchase) => purchase.tier.toLowerCase() === tier.toLowerCase()).reduce((total, purchase) => total + purchase.remainingClickThroughQuantity, 0),
  }));

  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm font-medium text-primary">Advertiser account</p>
        <h1 className="text-3xl font-bold">Welcome, {advertiser?.company || advertiser?.username || session?.user.name}</h1>
        <p className="mt-2 text-muted-foreground">Manage the campaigns included with your active advertising tiers.</p>
      </div>
      {session?.user.role === 'useradvertiser' && inactiveAds.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-2xl font-bold">Approved ads from inactive tiers</h2>
          <p className="text-sm text-muted-foreground">You can take these ads down now. Renew the tier to submit a replacement.</p>
          {inactiveAds.map(ad => <div key={ad.id} className="rounded-lg border p-4">
            <p className="font-medium">{ad.name}</p>
            <TakeDownAd kind={ad.kind} id={ad.id} name={ad.name} />
          </div>)}
        </section>
      )}
      {session?.user.role === 'useradvertiser' && activeTiers.length > 0 && <CampaignManager specs={campaignSpecs} campaigns={campaigns} sponsoredProduct={sponsoredProduct} diamondProduct={diamondProduct ? { ...diamondProduct, price: Number(diamondProduct.price), shippingFee: Number(diamondProduct.shippingFee) } : null} diamondSettings={{ fulfillmentWebhookUrl: advertiser?.fulfillmentWebhookUrl ?? null, fulfillmentWebhookSecret: advertiser?.fulfillmentWebhookSecret ?? null, stripeConnectAccountId: advertiser?.stripeConnectAccountId ?? null, paypalPayoutEmail: advertiser?.paypalPayoutEmail ?? null }} />}
      {session?.user.role === 'useradvertiser' && activeTiers.length > 0 && <ProductAddonManager tiers={activeTiers} balances={addonBalances} />}
      {session?.user.role === 'useradvertiser' && (activeTiers.length > 0 || addonSubmissions.length > 0) && <ProductAddonSubmissionManager key={addonSubmissions.map(item=>item.id+item.status).join()} balances={addonBalances} submissions={addonSubmissions.map(item => ({ ...item, price: item.price?.toString() ?? null }))} />}
      {session?.user.role === 'useradvertiser' && activeTiers.length === 0 && <p className="rounded-lg border p-4 text-sm text-muted-foreground">Subscribe to an advertising tier to upload a campaign.</p>}

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0"><CardTitle className="text-sm">Monthly budget</CardTitle><TrendingUp className="size-4 text-muted-foreground" /></CardHeader>
          <CardContent>
            {session?.user.role === 'useradvertiser'
              ? <MonthlyBudgetForm budget={Number(advertiser?.advertisingBudget ?? 0)} />
              : <p className="text-2xl font-bold">{formatCurrency(Number(advertiser?.advertisingBudget ?? 0))}</p>}
          </CardContent>
        </Card>
      </div>
      <CampaignPerformance campaigns={campaigns} period={period} now={analytics.generatedAt} />
      <AnalyticsDashboard data={analytics} basePath="/advertiser" params={params} accessLevel={accessLevel} currentPackage={currentPackage} packageEndsAt={packageEndsAt} />
    </div>
  );
}
