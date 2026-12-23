import { headers } from 'next/headers';
import { prisma } from '@/db/prisma';
import SponsoredProductCard from '@/components/sponsored-product-card';

function placementIndex(seed: string, count: number) {
  let hash = 0;
  for (const character of seed) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return hash % count;
}

export default async function SponsoredProductPlacement({ category = 'all' }: { category?: string }) {
  let products;
  try {
    const marketplaceTier = category.endsWith(' Marketplace') ? category.slice(0, -' Marketplace'.length) : null;
    const activeSubscriptions = await prisma.advertiserSubscription.findMany({
      where: { status: 'active', endsAt: { gt: new Date() } },
      select: { userId: true, tier: true },
    });
    const activeAddonUserIds = [...new Set(activeSubscriptions.map(({ userId }) => userId))];
    const platinumUserIds = [...new Set(activeSubscriptions
      .filter(({ tier }) => tier.toLowerCase() === 'platinum')
      .map(({ userId }) => userId))];
    const [included, addons] = await Promise.all([prisma.sponsoredProduct.findMany({
      where: {
        tier: marketplaceTier ? '__marketplace_addons_only__' : 'Platinum',
        status: 'approved',
        userId: { in: platinumUserIds },
      },
      select: { id: true, productName: true, imageUrl: true, targetUrl: true, frame: true },
    }), prisma.advertiserProductAddonSubmission.findMany({
      where: { type: 'clickThrough', status: 'approved', targetUrl: { not: null }, ...(marketplaceTier ? { tier: marketplaceTier } : {}), userId: { in: activeAddonUserIds } },
      select: { id: true, productName: true, imageUrl: true, targetUrl: true, frame: true },
    })]);
    products = [...included, ...addons.flatMap((product) => product.targetUrl ? [{ ...product, targetUrl: product.targetUrl }] : [])];
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Sponsored product lookup failed';
    console.error(`Unable to load sponsored product: ${message}`);
    return null;
  }

  if (products.length === 0) return null;

  // Distribute the premium first position across eligible Platinum advertisers.
  const requestHeaders = await headers();
  const visitorSeed = `${requestHeaders.get('x-forwarded-for') || ''}:${requestHeaders.get('user-agent') || ''}`;
  const product = products[placementIndex(visitorSeed, products.length)];
  return <SponsoredProductCard product={product} />;
}
