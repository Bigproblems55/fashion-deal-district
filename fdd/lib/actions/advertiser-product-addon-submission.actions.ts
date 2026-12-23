'use server';

import slugify from 'slugify';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { auth } from '@/auth';
import { prisma } from '@/db/prisma';
import { formatError } from '@/lib/utils';
import { subscriptionTiers } from '@/lib/advertiser-subscriptions';
import { withPrismaRetry } from '@/db/prisma-retry';

const base = z.object({
  tier: z.enum(subscriptionTiers),
  productName: z.string().trim().min(2).max(120),
  imageUrl: z
    .string()
    .url()
    .refine((url) => url.startsWith('https://'), 'Upload a product image first'),
  frame: z.enum(['none', 'frameAD1', 'framead2']),
});
const schema = z.discriminatedUnion('type', [
  base.extend({
    type: z.literal('clickThrough'),
    targetUrl: z
      .string()
      .url()
      .refine((url) => url.startsWith('https://'), 'Click-through URL must use HTTPS'),
  }),
  base.extend({
    type: z.literal('slug'),
    replacementId: z.string().uuid().optional(),
    requestedSlug: z
      .string()
      .trim()
      .min(3)
      .max(160)
      .transform((value) => slugify(value, { lower: true, strict: true })),
    price: z.coerce.number().positive().max(1_000_000),
    inventory: z.coerce.number().int().min(1).max(1_000_000),
    shippingFee: z.coerce.number().min(0).max(100_000),
    description: z.string().trim().min(20).max(10_000),
    specifications: z.record(z.string(), z.string().trim().max(500)).default({}),
  }),
]);

export async function submitProductAddon(input: z.input<typeof schema>) {
  let reserved: { id: string; field: 'remainingSlugQuantity' | 'remainingClickThroughQuantity' } | null = null;
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== 'useradvertiser')
      throw new Error('Advertiser account required');
    const data = schema.parse(input);
    const active = await prisma.advertiserSubscription.findFirst({
      where: {
        userId: session.user.id,
        tier: { equals: data.tier, mode: 'insensitive' },
        status: 'active',
        endsAt: { gt: new Date() },
      },
      select: { id: true },
    });
    if (!active) throw new Error(`An active ${data.tier} subscription is required`);
    if (data.type === 'slug') {
      const duplicate = await prisma.product.findUnique({
        where: { slug: data.requestedSlug },
        select: { id: true },
      });
      const pendingDuplicate = await prisma.advertiserProductAddonSubmission.findFirst({
        where: { requestedSlug: data.requestedSlug, status: { in: ['pending', 'approved'] } },
        select: { id: true },
      });
      if (data.replacementId) {
        const { replacementId, ...details } = data;
        const where = {
          id: replacementId,
          userId: session.user.id,
          tier: data.tier,
          type: 'slug',
          status: { in: ['withdrawn', 'denied'] },
          productId: { not: null },
          purchase: { status: 'paid' },
        };
        const previous = await prisma.advertiserProductAddonSubmission.findFirst({ where });
        if (!previous) throw new Error('Replacement slot unavailable');
        if (pendingDuplicate || (duplicate && duplicate.id !== previous.productId))
          throw new Error('That product slug is already in use');
        await prisma.advertiserProductAddonSubmission.update({
          where: {
            id: previous.id,
            userId: session.user.id,
            updatedAt: previous.updatedAt,
            status: previous.status,
          },
          data: {
            ...details,
            frame: data.frame === 'none' ? null : data.frame,
            status: 'pending',
            reviewedAt: null,
            denialReason: null,
          },
        });
        revalidatePath('/advertiser');
        revalidatePath('/admin/banner-approval');
        return { success: true, message: 'Replacement submitted for admin approval' };
      }
      if (duplicate || pendingDuplicate) throw new Error('That product slug is already in use');
    }
    const field = data.type === 'slug' ? 'remainingSlugQuantity' : 'remainingClickThroughQuantity';
    const purchase = await prisma.advertiserProductAddonPurchase.findFirst({
      where: { userId: session.user.id, tier: data.tier, status: 'paid', [field]: { gt: 0 } },
      orderBy: { paidAt: 'asc' },
      select: { id: true },
    });
    if (!purchase)
      throw new Error(
        `No unused ${data.type === 'slug' ? 'slug' : 'click-through'} add-on is available for ${data.tier}`,
      );
    const claimed = await prisma.advertiserProductAddonPurchase.updateMany({
      where: { id: purchase.id, [field]: { gt: 0 } },
      data: { [field]: { decrement: 1 } },
    });
    if (claimed.count !== 1) throw new Error('That product credit was already used. Refresh and try again.');
    reserved = { id: purchase.id, field };
    await prisma.advertiserProductAddonSubmission.create({
      data:
        data.type === 'slug'
          ? {
              userId: session.user.id,
              purchaseId: purchase.id,
              tier: data.tier,
              type: data.type,
              productName: data.productName,
              imageUrl: data.imageUrl,
              requestedSlug: data.requestedSlug,
              price: data.price,
              inventory: data.inventory,
              shippingFee: data.shippingFee,
              description: data.description,
              specifications: data.specifications,
              frame: data.frame === 'none' ? null : data.frame,
            }
          : {
              userId: session.user.id,
              purchaseId: purchase.id,
              tier: data.tier,
              type: data.type,
              productName: data.productName,
              imageUrl: data.imageUrl,
              targetUrl: data.targetUrl,
              frame: data.frame === 'none' ? null : data.frame,
            },
    });
    reserved = null;
    revalidatePath('/advertiser');
    revalidatePath('/admin/banner-approval');
    return {
      success: true,
      message: `${data.type === 'slug' ? 'Product slug' : 'Click-through product'} submitted for admin approval`,
    };
  } catch (error) {
    if (reserved)
      await prisma.advertiserProductAddonPurchase
        .update({ where: { id: reserved.id }, data: { [reserved.field]: { increment: 1 } } })
        .catch(() => undefined);
    return { success: false, message: formatError(error) };
  }
}

export async function reviewProductAddon(input: { id: string; decision: 'approve' | 'deny'; reason?: string }) {
  try {
    const session = await auth();
    if (session?.user.role !== 'admin') throw new Error('Admin access required');
    const submission = await withPrismaRetry(() =>
      prisma.advertiserProductAddonSubmission.findUnique({
        where: { id: z.string().uuid().parse(input.id) },
        include: { user: { select: { company: true, username: true } } },
      }),
    );
    if (!submission || submission.status !== 'pending') throw new Error('Pending product add-on was not found');
    if (input.decision === 'deny') {
      if (!input.reason || input.reason.trim().length < 5) throw new Error('Enter a denial reason');
      const creditField = submission.type === 'slug' ? 'remainingSlugQuantity' : 'remainingClickThroughQuantity';
      const reason = input.reason.trim();
      await prisma.$transaction(async (tx) => {
        await tx.advertiserProductAddonSubmission.update({
          where: { id: submission.id, status: 'pending', updatedAt: submission.updatedAt },
          data: { status: 'denied', denialReason: reason, reviewedAt: new Date() },
        });
        if (!submission.productId)
          await tx.advertiserProductAddonPurchase.update({
            where: { id: submission.purchaseId },
            data: { [creditField]: { increment: 1 } },
          });
      });
    } else if (submission.type === 'slug') {
      if (
        !submission.requestedSlug ||
        submission.price === null ||
        submission.inventory === null ||
        submission.shippingFee === null ||
        !submission.description
      )
        throw new Error('Slug product data is incomplete');
      const data = {
        name: submission.productName,
        slug: submission.requestedSlug!,
        category: `${submission.tier} Marketplace`,
        brand: submission.user.company || submission.user.username || `${submission.tier} Advertiser`,
        description: submission.description!,
        images: [submission.imageUrl],
        specifications: submission.specifications ?? {},
        stock: submission.inventory!,
        originalPrice: submission.price!,
        price: submission.price!,
        sponsoredFrame: submission.frame,
        diamondAdvertiserId: submission.userId,
        diamondShippingFee: submission.shippingFee!,
      };
      await prisma.$transaction(async (tx) => {
        const product = submission.productId
          ? await tx.product.update({
              where: { id: submission.productId, diamondAdvertiserId: submission.userId, adHidden: true },
              data: { ...data, adHidden: false, salePrice: null, brandPrice: null },
            })
          : await tx.product.create({ data });
        await tx.advertiserProductAddonSubmission.update({
          where: { id: submission.id, status: 'pending', updatedAt: submission.updatedAt },
          data: { status: 'approved', productId: product.id, reviewedAt: new Date(), denialReason: null },
        });
      });
    } else {
      await withPrismaRetry(() =>
        prisma.advertiserProductAddonSubmission.update({
          where: { id: submission.id, status: 'pending', updatedAt: submission.updatedAt },
          data: { status: 'approved', reviewedAt: new Date(), denialReason: null },
        }),
      );
    }
    revalidatePath('/advertiser');
    revalidatePath('/admin/banner-approval');
    revalidatePath('/', 'layout');
    return { success: true, message: `Product add-on ${input.decision === 'approve' ? 'approved' : 'denied'}` };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}
