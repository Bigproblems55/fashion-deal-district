'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/auth';
import { prisma } from '@/db/prisma';
import {
  advertiserPlacementSpecs,
  diamondSearchTopSpec,
  goldSearchSidebarSpec,
  isCampaignPlacementAllowed,
  platinumSearchTopSpec,
  subscriptionTiers,
  type CampaignPlacement,
} from '@/lib/advertiser-subscriptions';
import { z } from 'zod';
import { formatError } from '@/lib/utils';

export async function createAdvertiserCampaign(input: {
  tier: string;
  placement: CampaignPlacement;
  imageUrl: string;
  width: number;
  height: number;
  targetUrl?: string;
}) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== 'useradvertiser')
    return { success: false, message: 'Advertiser account required' };
  if (!subscriptionTiers.includes(input.tier as (typeof subscriptionTiers)[number]))
    return { success: false, message: 'Invalid advertising tier' };
  const tier = input.tier as keyof typeof advertiserPlacementSpecs;
  if (!isCampaignPlacementAllowed(tier, input.placement))
    return { success: false, message: 'Invalid banner placement for this tier' };
  const limits =
    input.placement === 'search-sidebar'
      ? goldSearchSidebarSpec
      : input.placement === 'search-top'
        ? tier === 'Diamond'
          ? diamondSearchTopSpec
          : platinumSearchTopSpec
        : advertiserPlacementSpecs[tier];
  if (!/^https:\/\//.test(input.imageUrl) || !input.imageUrl.includes('ufs'))
    return { success: false, message: 'Upload a banner image first' };
  if (
    !Number.isInteger(input.width) ||
    !Number.isInteger(input.height) ||
    input.width < 1 ||
    input.height < 1 ||
    input.width > limits.width ||
    input.height > limits.height
  ) {
    return { success: false, message: `Banner dimensions must be at most ${limits.width} × ${limits.height} px` };
  }
  if (input.targetUrl && !/^https:\/\//.test(input.targetUrl))
    return { success: false, message: 'Destination link must start with https://' };

  const active = await prisma.advertiserSubscription.findFirst({
    where: { userId: session.user.id, tier, status: 'active', endsAt: { gt: new Date() } },
    select: { id: true },
  });
  if (!active) return { success: false, message: 'An active subscription for this tier is required' };
  const existing = await prisma.advertiserCampaign.findUnique({
    where: { userId_tier_placement: { userId: session.user.id, tier, placement: input.placement } },
    select: { id: true, status: true },
  });
  if (existing && !['denied', 'withdrawn'].includes(existing.status)) {
    return {
      success: false,
      message:
        existing.status === 'pending'
          ? 'This banner is awaiting admin approval'
          : 'This tier already has an approved campaign',
    };
  }

  if (existing) {
    await prisma.advertiserCampaign.update({
      where: { id: existing.id, userId: session.user.id, status: existing.status },
      data: {
        imageUrl: input.imageUrl,
        width: input.width,
        height: input.height,
        targetUrl: input.targetUrl || null,
        status: 'pending',
        denialReason: null,
        reviewedAt: null,
      },
    });
  } else {
    await prisma.advertiserCampaign.create({
      data: {
        userId: session.user.id,
        tier,
        placement: input.placement,
        imageUrl: input.imageUrl,
        width: input.width,
        height: input.height,
        targetUrl: input.targetUrl || null,
      },
    });
  }
  revalidatePath('/advertiser');
  revalidatePath('/admin/banner-approval');
  const placementLabel =
    input.placement === 'search-sidebar'
      ? 'search sidebar'
      : input.placement === 'search-top'
        ? 'search page top'
        : 'primary';
  return { success: true, message: `${tier} ${placementLabel} banner submitted for admin approval` };
}

const reviewSchema = z.discriminatedUnion('decision', [
  z.object({ campaignId: z.string().uuid(), decision: z.literal('approve'), reason: z.string().optional() }),
  z.object({
    campaignId: z.string().uuid(),
    decision: z.literal('deny'),
    reason: z.string().trim().min(5, 'Enter a reason for denying this banner').max(1000),
  }),
]);

export async function reviewAdvertiserCampaign(input: {
  campaignId: string;
  decision: 'approve' | 'deny';
  reason?: string;
}) {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== 'admin')
      return { success: false, message: 'Admin access required' };

    const parsed = reviewSchema.safeParse(input);
    if (!parsed.success) return { success: false, message: parsed.error.issues[0]?.message || 'Invalid review' };

    const campaign = await prisma.advertiserCampaign.findUnique({
      where: { id: parsed.data.campaignId },
      select: { id: true, userId: true, tier: true, updatedAt: true, status: true },
    });
    if (!campaign) return { success: false, message: 'Banner submission not found' };
    if (campaign.status !== 'pending') return { success: false, message: 'This banner has already been reviewed' };

    const approved = parsed.data.decision === 'approve';
    await prisma.advertiserCampaign.update({
      where: { id: campaign.id, status: 'pending', updatedAt: campaign.updatedAt },
      data: {
        status: approved ? 'approved' : 'denied',
        denialReason: approved ? null : parsed.data.reason,
        reviewedAt: new Date(),
      },
    });
    try {
      await prisma.notification.create({
        data: {
          userId: campaign.userId,
          type: approved ? 'banner_approved' : 'banner_denied',
          title: `${campaign.tier} banner ${approved ? 'approved' : 'denied'}`,
          message: approved
            ? `Your ${campaign.tier} banner was approved and is now eligible for its site placement.`
            : `Your ${campaign.tier} banner was denied: ${parsed.data.reason}`,
          link: '/advertiser',
        },
      });
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : 'unavailable';
      console.warn(`Banner reviewed, but its notification could not be created (${code}).`);
    }

    revalidatePath('/admin/banner-approval');
    revalidatePath('/advertiser');
    if (approved) {
      revalidatePath('/');
      revalidatePath('/search');
    }
    return { success: true, message: `Banner ${approved ? 'approved' : 'denied'}` };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}
