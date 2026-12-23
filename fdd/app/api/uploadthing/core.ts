import { auth } from '@/auth';
import { createUploadthing, type FileRouter } from 'uploadthing/next';
import { UploadThingError } from 'uploadthing/server';
import { prisma } from '@/db/prisma';
import { isCampaignPlacementAllowed, subscriptionTiers } from '@/lib/advertiser-subscriptions';
import { z } from 'zod';

const upload = createUploadthing();

export const ourFileRouter = {
  imageUploader: upload({
    image: {
      maxFileSize: '4MB',
      maxFileCount: 18,
    },
  })
    .middleware(async () => {
      const session = await auth();

      if (!session?.user?.id || session.user.role !== 'admin') {
        throw new UploadThingError('Unauthorized');
      }

      return { userId: session.user.id };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      return {
        uploadedBy: metadata.userId,
        url: file.ufsUrl,
      };
    }),
  advertiserBanner: upload({ image: { maxFileSize: '4MB', maxFileCount: 1 } })
    .input(z.object({ tier: z.enum(subscriptionTiers), placement: z.enum(['primary', 'search-sidebar', 'search-top']) }))
    .middleware(async ({ input }) => {
      const session = await auth();
      if (!session?.user?.id || session.user.role !== 'useradvertiser') throw new UploadThingError('Advertiser account required');
      const tier = input?.tier;
      if (typeof tier !== 'string' || !subscriptionTiers.includes(tier as (typeof subscriptionTiers)[number])) throw new UploadThingError('Invalid advertising tier');
      if (!isCampaignPlacementAllowed(tier as (typeof subscriptionTiers)[number], input.placement)) throw new UploadThingError('Invalid banner placement for this tier');
      const active = await prisma.advertiserSubscription.findFirst({
        where: { userId: session.user.id, tier, status: 'active', endsAt: { gt: new Date() } },
        select: { id: true },
      });
      if (!active) throw new UploadThingError('An active subscription for this tier is required');
      const existing = await prisma.advertiserCampaign.findUnique({
        where: { userId_tier_placement: { userId: session.user.id, tier, placement: input.placement } },
        select: { status: true },
      });
      if (existing && !['denied', 'withdrawn'].includes(existing.status)) {
        throw new UploadThingError(existing.status === 'pending' ? 'This banner is awaiting admin approval' : 'This tier already has an approved campaign');
      }
      return { userId: session.user.id, tier, placement: input.placement };
    })
    .onUploadComplete(async ({ metadata, file }) => ({ uploadedBy: metadata.userId, tier: metadata.tier, url: file.ufsUrl })),
  sponsoredProductImage: upload({ image: { maxFileSize: '4MB', maxFileCount: 1 } })
    .middleware(async () => {
      const session = await auth();
      if (!session?.user?.id || session.user.role !== 'useradvertiser') throw new UploadThingError('Advertiser account required');
      const active = await prisma.advertiserSubscription.findFirst({
        where: { userId: session.user.id, tier: 'Platinum', status: 'active', endsAt: { gt: new Date() } },
        select: { id: true },
      });
      if (!active) throw new UploadThingError('An active Platinum subscription is required');
      const existing = await prisma.sponsoredProduct.findUnique({
        where: { userId_tier: { userId: session.user.id, tier: 'Platinum' } },
        select: { status: true },
      });
      if (existing && !['denied', 'withdrawn'].includes(existing.status)) throw new UploadThingError(existing.status === 'pending' ? 'This product is awaiting admin approval' : 'Your sponsored product is already approved');
      return { userId: session.user.id };
    })
    .onUploadComplete(async ({ metadata, file }) => ({ uploadedBy: metadata.userId, url: file.ufsUrl })),
  diamondProductImage: upload({ image: { maxFileSize: '4MB', maxFileCount: 1 } })
    .middleware(async () => {
      const session = await auth();
      if (!session?.user?.id || session.user.role !== 'useradvertiser') throw new UploadThingError('Advertiser account required');
      const active = await prisma.advertiserSubscription.findFirst({ where: { userId: session.user.id, tier: { equals: 'Diamond', mode: 'insensitive' }, status: 'active', endsAt: { gt: new Date() } }, select: { id: true } });
      if (!active) throw new UploadThingError('An active Diamond subscription is required');
      return { userId: session.user.id };
    })
    .onUploadComplete(async ({ metadata, file }) => ({ uploadedBy: metadata.userId, url: file.ufsUrl })),
  productAddonImage: upload({ image: { maxFileSize: '4MB', maxFileCount: 1 } })
    .input(z.object({ tier: z.enum(subscriptionTiers), type: z.enum(['slug', 'clickThrough']), replacementId: z.string().uuid().optional() }))
    .middleware(async ({ input }) => {
      const session = await auth();
      if (!session?.user?.id || session.user.role !== 'useradvertiser') throw new UploadThingError('Advertiser account required');
      const field = input.type === 'slug' ? 'remainingSlugQuantity' : 'remainingClickThroughQuantity';
      const credit = await prisma.advertiserProductAddonPurchase.findFirst({ where: { userId: session.user.id, tier: input.tier, status: 'paid', [field]: { gt: 0 } }, select: { id: true } });
      const replacement = !credit && input.replacementId && input.type === 'slug' &&
        await prisma.advertiserProductAddonSubmission.findFirst({
          where: { id: input.replacementId, userId: session.user.id, tier: input.tier, type: 'slug', productId: { not: null }, status: { in: ['withdrawn', 'denied'] }, purchase: { status: 'paid' } },
          select: { id: true },
        });
      if (!credit && !replacement) throw new UploadThingError(`No unused ${input.type === 'slug' ? 'slug' : 'click-through'} product add-on is available`);
      return { userId: session.user.id, tier: input.tier, type: input.type };
    })
    .onUploadComplete(async ({ metadata, file }) => ({ uploadedBy: metadata.userId, tier: metadata.tier, type: metadata.type, url: file.ufsUrl })),
} satisfies FileRouter;

export type OurFileRouter = typeof ourFileRouter;
