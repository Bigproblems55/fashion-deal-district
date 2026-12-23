'use server';

import { auth } from '@/auth';
import { prisma } from '@/db/prisma';
import { assertCouponIsUsable, calculateCouponDiscount, NEW_CUSTOMER_CODE, normalizeCouponCode, VIP_CODE } from '@/lib/coupons';
import { formatError } from '@/lib/utils';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

const couponSchema = z.object({
  code: z.string().trim().min(3).max(40).regex(/^[A-Za-z0-9_-]+$/, 'Use letters, numbers, underscores, or hyphens'),
  percentOff: z.coerce.number<number>().int().min(1).max(100),
  availableAt: z.coerce.date(),
  expiresAt: z.coerce.date(),
}).refine((value) => value.expiresAt > value.availableAt, {
  message: 'Expiration must be after the availability date',
  path: ['expiresAt'],
});

async function requireAdminSession() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== 'admin') throw new Error('Administrator access required');
}

export async function createCoupon(input: z.input<typeof couponSchema>) {
  try {
    await requireAdminSession();
    const parsed = couponSchema.parse(input);
    const code = normalizeCouponCode(parsed.code);
    if (code === NEW_CUSTOMER_CODE || code === VIP_CODE) throw new Error(`${code} is a built-in code and already exists`);
    await prisma.$transaction(async (tx) => {
      await tx.coupon.create({ data: { ...parsed, code } });
      const users = await tx.user.findMany({
        where: { role: { not: 'admin' } },
        select: { id: true },
      });
      if (users.length) {
        await tx.notification.createMany({
          data: users.map(({ id: userId }) => ({
            userId,
            type: 'coupon',
            title: 'New coupon available',
            message: `Use ${code} to save ${parsed.percentOff}% before it expires.`,
            link: '/user/codes',
          })),
        });
      }
    });
    revalidatePath('/admin/codes');
    revalidatePath('/user/codes');
    return { success: true, message: `${code} created` };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}

export async function deleteCoupon(id: string) {
  try {
    await requireAdminSession();
    const coupon = await prisma.coupon.findUnique({ where: { id } });
    if (!coupon) throw new Error('Coupon not found');
    if (coupon.code === NEW_CUSTOMER_CODE || coupon.code === VIP_CODE) throw new Error(`The built-in ${coupon.code} code cannot be deleted`);
    await prisma.coupon.delete({ where: { id } });
    revalidatePath('/admin/codes');
    revalidatePath('/user/codes');
    return { success: true, message: 'Coupon deleted' };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}

export async function getAllCoupons({ page = 1, limit = 18 }: { page?: number; limit?: number } = {}) {
  await requireAdminSession();
  const [data, dataCount] = await Promise.all([
    prisma.coupon.findMany({ orderBy: { createdAt: 'desc' }, take: limit, skip: (page - 1) * limit }),
    prisma.coupon.count(),
  ]);
  return { data, totalPages: Math.ceil(dataCount / limit) };
}

export async function getMyAvailableCoupons() {
  const session = await auth();
  if (!session?.user?.id) throw new Error('User is not authenticated');
  const now = new Date();
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { newCustomerCouponEligible: true },
  });
  if (!user) throw new Error('User not found');
  const hasVerifiedPurchase = await prisma.order.count({
    where: { userId: session.user.id, isPaid: true, items: { some: {} } },
  }) > 0;
  const excludedCodes = [
    ...(!user.newCustomerCouponEligible ? [NEW_CUSTOMER_CODE] : []),
    ...(!hasVerifiedPurchase ? [VIP_CODE] : []),
  ];
  return prisma.coupon.findMany({
    where: {
      availableAt: { lte: now },
      expiresAt: { gt: now },
      ...(excludedCodes.length && { code: { notIn: excludedCodes } }),
    },
    orderBy: [{ percentOff: 'desc' }, { expiresAt: 'asc' }],
  });
}

export async function validateCoupon(code: string, itemsPrice: number) {
  try {
    const session = await auth();
    if (!session?.user?.id) throw new Error('User is not authenticated');
    const normalizedCode = normalizeCouponCode(code);
    const [coupon, user, verifiedPurchases] = await Promise.all([
      prisma.coupon.findUnique({ where: { code: normalizedCode } }),
      prisma.user.findUnique({ where: { id: session.user.id }, select: { newCustomerCouponEligible: true } }),
      prisma.order.count({ where: { userId: session.user.id, isPaid: true, items: { some: {} } } }),
    ]);
    if (!user) throw new Error('User not found');
    const usable = assertCouponIsUsable(coupon, user.newCustomerCouponEligible, new Date(), verifiedPurchases > 0);
    const discount = calculateCouponDiscount(Math.max(0, Number(itemsPrice) || 0), usable.percentOff);
    return { success: true, message: `${usable.percentOff}% discount applied`, code: usable.code, percentOff: usable.percentOff, discount };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}
