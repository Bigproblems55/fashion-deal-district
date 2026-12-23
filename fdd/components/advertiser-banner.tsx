import Image from 'next/image';
import { prisma } from '@/db/prisma';
import type { CampaignPlacement, SubscriptionTier } from '@/lib/advertiser-subscriptions';

type AdvertiserBannerProps = {
  tier: SubscriptionTier;
  placement?: CampaignPlacement;
  className?: string;
};

export default async function AdvertiserBanner({ tier, placement = 'primary', className = '' }: AdvertiserBannerProps) {
  let campaign;
  try {
    campaign = await prisma.advertiserCampaign.findFirst({
      where: {
        tier,
        placement,
        status: 'approved',
        user: {
          adSubscriptions: {
            some: {
              tier,
              status: 'active',
              endsAt: { gt: new Date() },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  } catch (error) {
    const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : 'unavailable';
    console.warn(`${tier} advertisement temporarily unavailable (${code}).`);
    return null;
  }

  if (!campaign) return null;

  const banner = (
    <Image
      data-campaign-id={campaign.id}
      src={campaign.imageUrl}
      alt={`${tier} sponsored advertisement`}
      width={campaign.width}
      height={campaign.height}
      className='h-auto max-h-full w-auto max-w-full object-contain'
      unoptimized
    />
  );

  return (
    <aside
      aria-label='Sponsored advertisement'
      className={`mx-auto flex flex-col items-center gap-1 ${className}`}
      style={{ maxWidth: `${campaign.width}px` }}
    >
      <span className='text-[10px] uppercase tracking-wider text-muted-foreground'>Advertisement</span>
      {campaign.targetUrl ? (
        <a data-ad-id={campaign.id} href={campaign.targetUrl} target='_blank' rel='noopener noreferrer sponsored'>
          {banner}
        </a>
      ) : banner}
    </aside>
  );
}
