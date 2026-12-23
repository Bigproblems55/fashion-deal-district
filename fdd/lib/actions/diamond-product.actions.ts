'use server';

import { randomBytes } from 'crypto';
import { revalidatePath } from 'next/cache';
import slugify from 'slugify';
import { z } from 'zod';
import { auth } from '@/auth';
import { prisma } from '@/db/prisma';
import { formatError } from '@/lib/utils';

const frames = ['none', 'frameAD1', 'framead2'] as const;
const submissionSchema = z.object({
  productName: z.string().trim().min(3).max(120),
  requestedSlug: z
    .string()
    .trim()
    .min(3)
    .max(160)
    .transform((value) => slugify(value, { lower: true, strict: true })),
  imageUrl: z
    .string()
    .url()
    .refine((url) => url.startsWith('https://') && url.includes('ufs'), 'Upload a product image first'),
  price: z.coerce.number().positive().max(1_000_000),
  inventory: z.coerce.number().int().min(1).max(1_000_000),
  shippingFee: z.coerce.number().min(0).max(100_000),
  description: z.string().trim().min(20).max(10_000),
  frame: z.enum(frames),
  specifications: z.record(z.string(), z.string().trim().max(500)),
});

export async function submitDiamondProduct(input: z.input<typeof submissionSchema>) {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== 'useradvertiser')
      throw new Error('Advertiser account required');
    const data = submissionSchema.parse(input);
    const active = await prisma.advertiserSubscription.findFirst({
      where: {
        userId: session.user.id,
        tier: { equals: 'Diamond', mode: 'insensitive' },
        status: 'active',
        endsAt: { gt: new Date() },
      },
      select: { id: true },
    });
    if (!active) throw new Error('An active Diamond subscription is required');
    const existingSlug = await prisma.product.findUnique({
      where: { slug: data.requestedSlug },
      select: { id: true },
    });
    const current = await prisma.diamondProductSubmission.findUnique({ where: { userId: session.user.id } });
    if (current && !['denied', 'withdrawn'].includes(current.status))
      throw new Error('Take down the approved product before replacing it.');
    if (existingSlug && existingSlug.id !== current?.productId)
      throw new Error('That product slug is already in use');
    if (current) {
      await prisma.diamondProductSubmission.update({
        where: { id: current.id, userId: session.user.id, status: current.status },
        data: {
          ...data,
          frame: data.frame === 'none' ? null : data.frame,
          specifications: data.specifications,
          status: 'pending',
          denialReason: null,
          reviewedAt: null,
        },
      });
    } else {
      await prisma.diamondProductSubmission.create({
        data: {
          userId: session.user.id,
          ...data,
          frame: data.frame === 'none' ? null : data.frame,
          specifications: data.specifications,
        },
      });
    }
    revalidatePath('/advertiser');
    revalidatePath('/admin/banner-approval');
    return { success: true, message: 'Diamond product submitted for admin approval' };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}

export async function saveDiamondIntegrationSettings(input: {
  fulfillmentWebhookUrl: string;
  paypalPayoutEmail: string;
}) {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== 'useradvertiser')
      throw new Error('Advertiser account required');
    const parsed = z
      .object({
        fulfillmentWebhookUrl: z
          .string()
          .url()
          .refine((url) => url.startsWith('https://'), 'Webhook must use HTTPS'),
        paypalPayoutEmail: z.string().email(),
      })
      .parse(input);
    const current = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { fulfillmentWebhookSecret: true },
    });
    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        ...parsed,
        fulfillmentWebhookSecret: current?.fulfillmentWebhookSecret || randomBytes(32).toString('hex'),
      },
    });
    revalidatePath('/advertiser');
    return { success: true, message: 'Diamond integration settings saved' };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}

export async function reviewDiamondProduct(input: { id: string; decision: 'approve' | 'deny'; reason?: string }) {
  try {
    const session = await auth();
    if (session?.user.role !== 'admin') throw new Error('Admin access required');
    const submission = await prisma.diamondProductSubmission.findUnique({
      where: { id: z.string().uuid().parse(input.id) },
      include: { user: { select: { company: true, username: true } } },
    });
    if (!submission || submission.status !== 'pending') throw new Error('Pending Diamond product not found');
    if (input.decision === 'deny') {
      if (!input.reason || input.reason.trim().length < 5) throw new Error('Enter a denial reason');
      await prisma.diamondProductSubmission.update({
        where: { id: submission.id, status: 'pending', updatedAt: submission.updatedAt },
        data: { status: 'denied', denialReason: input.reason.trim(), reviewedAt: new Date() },
      });
    } else {
      const data = {
        name: submission.productName,
        slug: submission.requestedSlug,
        category: 'Diamond Marketplace',
        brand: submission.user.company || submission.user.username || 'Diamond Advertiser',
        description: submission.description,
        images: [submission.imageUrl],
        specifications: submission.specifications ?? {},
        stock: submission.inventory,
        originalPrice: submission.price,
        price: submission.price,
        sponsoredFrame: submission.frame,
        diamondAdvertiserId: submission.userId,
        diamondShippingFee: submission.shippingFee,
      };
      await prisma.$transaction(async (tx) => {
        const product = submission.productId
          ? await tx.product.update({
              where: { id: submission.productId, diamondAdvertiserId: submission.userId, adHidden: true },
              data: { ...data, adHidden: false, salePrice: null, brandPrice: null },
            })
          : await tx.product.create({ data });
        await tx.diamondProductSubmission.update({
          where: { id: submission.id, status: 'pending', updatedAt: submission.updatedAt },
          data: { status: 'approved', productId: product.id, reviewedAt: new Date(), denialReason: null },
        });
      });
    }
    revalidatePath('/advertiser');
    revalidatePath('/admin/banner-approval');
    revalidatePath('/', 'layout');
    return { success: true, message: `Diamond product ${input.decision === 'approve' ? 'approved' : 'denied'}` };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}
