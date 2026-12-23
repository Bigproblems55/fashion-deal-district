'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { auth } from '@/auth';
import { prisma } from '@/db/prisma';
import { formatError } from '@/lib/utils';

const frames = ['frameAD1', 'framead2', 'none'] as const;

const submissionSchema = z.object({
  productName: z.string().trim().min(2, 'Enter a product name').max(120),
  imageUrl: z
    .string()
    .url()
    .refine((url) => url.startsWith('https://') && url.includes('ufs'), 'Upload a product image first'),
  targetUrl: z
    .string()
    .url('Enter a valid click-through URL')
    .refine((url) => url.startsWith('https://'), 'Click-through URL must start with https://'),
  frame: z.enum(frames),
});

export async function submitSponsoredProduct(input: z.input<typeof submissionSchema>) {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== 'useradvertiser')
      return { success: false, message: 'Advertiser account required' };
    const parsed = submissionSchema.safeParse(input);
    if (!parsed.success)
      return { success: false, message: parsed.error.issues[0]?.message || 'Invalid product submission' };

    const active = await prisma.advertiserSubscription.findFirst({
      where: {
        userId: session.user.id,
        tier: { equals: 'Platinum', mode: 'insensitive' },
        status: 'active',
        endsAt: { gt: new Date() },
      },
      select: { id: true },
    });
    if (!active) return { success: false, message: 'An active Platinum subscription is required' };

    const existing = await prisma.sponsoredProduct.findUnique({
      where: { userId_tier: { userId: session.user.id, tier: 'Platinum' } },
      select: { id: true, status: true },
    });
    if (existing && !['denied', 'withdrawn'].includes(existing.status)) {
      return {
        success: false,
        message:
          existing.status === 'pending'
            ? 'This product is awaiting admin approval'
            : 'Your sponsored product is already approved',
      };
    }

    const data = {
      productName: parsed.data.productName,
      imageUrl: parsed.data.imageUrl,
      targetUrl: parsed.data.targetUrl,
      frame: parsed.data.frame === 'none' ? null : parsed.data.frame,
      status: 'pending',
      denialReason: null,
      reviewedAt: null,
    };
    if (existing) {
      await prisma.sponsoredProduct.update({
        where: { id: existing.id, userId: session.user.id, status: existing.status },
        data: data,
      });
    } else {
      await prisma.sponsoredProduct.create({ data: { userId: session.user.id, tier: 'Platinum', ...data } });
    }
    revalidatePath('/advertiser');
    revalidatePath('/admin/banner-approval');
    return { success: true, message: 'Sponsored product submitted for admin approval' };
  } catch (error) {
    return { success: false, message: formatError(error) || 'Unable to submit the sponsored product' };
  }
}

const reviewSchema = z.discriminatedUnion('decision', [
  z.object({
    sponsoredProductId: z.string().uuid(),
    decision: z.literal('approve'),
    reason: z.string().optional(),
  }),
  z.object({
    sponsoredProductId: z.string().uuid(),
    decision: z.literal('deny'),
    reason: z.string().trim().min(5, 'Enter a reason for denying this product').max(1000),
  }),
]);

export async function reviewSponsoredProduct(input: {
  sponsoredProductId: string;
  decision: 'approve' | 'deny';
  reason?: string;
}) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== 'admin')
    return { success: false, message: 'Admin access required' };
  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) return { success: false, message: parsed.error.issues[0]?.message || 'Invalid review' };

  const product = await prisma.sponsoredProduct.findUnique({ where: { id: parsed.data.sponsoredProductId } });
  if (!product) return { success: false, message: 'Sponsored product submission not found' };
  if (product.status !== 'pending') return { success: false, message: 'This product has already been reviewed' };
  const approved = parsed.data.decision === 'approve';

  await prisma.sponsoredProduct.update({
    where: { id: product.id, status: 'pending', updatedAt: product.updatedAt },
    data: {
      status: approved ? 'approved' : 'denied',
      denialReason: approved ? null : parsed.data.reason,
      reviewedAt: new Date(),
    },
  });
  try {
    await prisma.notification.create({
      data: {
        userId: product.userId,
        type: approved ? 'sponsored_product_approved' : 'sponsored_product_denied',
        title: `Sponsored product ${approved ? 'approved' : 'denied'}`,
        message: approved
          ? 'Your Platinum sponsored product is now being promoted in product results.'
          : `Your sponsored product was denied: ${parsed.data.reason}`,
        link: '/advertiser',
      },
    });
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : 'unavailable';
    console.warn(`Sponsored product reviewed, but its notification could not be created (${code}).`);
  }
  revalidatePath('/advertiser');
  revalidatePath('/admin/banner-approval');
  revalidatePath('/search');
  return { success: true, message: `Sponsored product ${approved ? 'approved' : 'denied'}` };
}
