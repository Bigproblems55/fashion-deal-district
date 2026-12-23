'use server';

import { canTrackRequest } from '@/lib/request-consent';
import { auth } from '@/auth';
import { prisma } from '@/db/prisma';
import { requireAdmin } from '@/lib/auth-guard';
import { formatError } from '@/lib/utils';
import { revalidatePath } from 'next/cache';

export async function recordProductView(productId: string) {
  const session = await auth();
  if (!session?.user?.id || !await canTrackRequest()) return { viewCount: 0, showToUser: false };

  const [view, preference] = await prisma.$transaction([
    prisma.productView.upsert({
      where: { userId_productId: { userId: session.user.id, productId } },
      create: { userId: session.user.id, productId, viewCount: 1 },
      update: { viewCount: { increment: 1 } },
      select: { viewCount: true },
    }),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { showViewedProducts: true },
    }),
  ]);
  return { viewCount: view.viewCount, showToUser: preference?.showViewedProducts ?? true };
}

export async function getMyProductViewCount(productId: string) {
  const session = await auth();
  if (!session?.user?.id) return 0;
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      showViewedProducts: true,
      productViews: { where: { productId }, select: { viewCount: true } },
    },
  });
  return user?.showViewedProducts ? (user.productViews[0]?.viewCount ?? 0) : 0;
}

export async function updateViewedProductsPreference(showViewedProducts: boolean) {
  try {
    const session = await auth();
    if (!session?.user?.id) throw new Error('You must be signed in');
    await prisma.user.update({ where: { id: session.user.id }, data: { showViewedProducts } });
    revalidatePath('/');
    revalidatePath('/search');
    revalidatePath('/user/profile');
    revalidatePath('/user/viewed-products');
    return { success: true, message: showViewedProducts ? 'Viewed-product history is visible' : 'Viewed-product history is hidden' };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}

export async function getViewedProductsForUser(userId: string, page: number, admin = false) {
  const session = await auth();
  if (!session?.user?.id) throw new Error('User is not authorized');
  if (admin) await requireAdmin();
  else if (session.user.id !== userId) throw new Error('User is not authorized');

  const preference = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, showViewedProducts: true },
  });
  if (!preference) throw new Error('User not found');
  if (!admin && !preference.showViewedProducts) {
    return { data: [], page: 1, totalPages: 1, totalProducts: 0, totalViews: 0, userName: preference.name, hidden: true };
  }

  const totalProducts = await prisma.productView.count({ where: { userId } });
  const totalPages = Math.max(1, Math.ceil(totalProducts / 25));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const [views, totals] = await Promise.all([
    prisma.productView.findMany({
      where: { userId },
      orderBy: [{ viewCount: 'desc' }, { lastViewedAt: 'desc' }],
      take: 25,
      skip: (currentPage - 1) * 25,
      include: { product: true },
    }),
    prisma.productView.aggregate({ where: { userId }, _sum: { viewCount: true } }),
  ]);

  return {
    data: views.map(({ product, viewCount }) => ({ ...product, viewCount })),
    page: currentPage,
    totalPages,
    totalProducts,
    totalViews: totals._sum.viewCount ?? 0,
    userName: preference.name,
    hidden: false,
  };
}
