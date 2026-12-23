'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { auth } from '@/auth';
import { prisma } from '@/db/prisma';

const request = z.object({
  kind: z.enum(['banner', 'sponsored', 'diamond', 'addon']),
  id: z.string().uuid(),
});

export async function withdrawAd(input: z.infer<typeof request>) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId || session.user.role !== 'useradvertiser')
    return { success: false, message: 'Advertiser account required' };
  const parsed = request.safeParse(input);
  if (!parsed.success) return { success: false, message: 'Invalid ad' };
  const { id, kind } = parsed.data;
  const where = { id, userId, status: 'approved' };
  const data = { status: 'withdrawn', reviewedAt: null, denialReason: null };
  try {
    await prisma.$transaction(async (tx) => {
      if (kind === 'banner') {
        await tx.advertiserCampaign.update({ where, data });
      } else if (kind === 'sponsored') {
        await tx.sponsoredProduct.update({ where, data });
      } else {
        const ad =
          kind === 'diamond'
            ? await tx.diamondProductSubmission.update({ where, data })
            : await tx.advertiserProductAddonSubmission.update({ where, data });
        if (ad.productId) {
          await tx.product.update({
            where: { id: ad.productId, diamondAdvertiserId: userId },
            data: { adHidden: true },
          });
        } else if ('type' in ad && ad.type === 'clickThrough') {
          await tx.advertiserProductAddonPurchase.update({
            where: { id: ad.purchaseId, userId, status: 'paid' },
            data: { remainingClickThroughQuantity: { increment: 1 } },
          });
        }
      }
    });
  } catch {
    return {
      success: false,
      message: 'Could not take down this ad. Refresh and try again.',
    };
  }
  revalidatePath('/', 'layout');
  return {
    success: true,
    message:
      'Ad taken down. A replacement needs admin approval before going live.',
  };
}
