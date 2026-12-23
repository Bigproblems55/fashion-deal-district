'use server';

import { canTrackRequest } from '@/lib/request-consent';
import { auth } from '@/auth';
import { prisma } from '@/db/prisma';
import { formatError } from '@/lib/utils';
import { revalidatePath } from 'next/cache';

async function currentUserId() {
  const session = await auth();
  if (!session?.user?.id) throw new Error('Please sign in to use your wishlist');
  return session.user.id;
}

function revalidateWishlist(productSlug?: string) {
  revalidatePath('/');
  revalidatePath('/search');
  revalidatePath('/user/wishlist');
  revalidatePath('/user/profile');
  if (productSlug) revalidatePath(`/product/${productSlug}`);
}

export async function getMyWishlistStatus(productId: string) {
  const { signedIn, enabled, productIds } = await getMyWishlistForProducts([productId]);
  return { signedIn, enabled, isWishlisted: productIds.includes(productId) };
}

export async function getMyWishlistForProducts(productIds: string[]) {
  const session = await auth();
  if (!session?.user?.id) return { signedIn: false, enabled: true, productIds: [] };
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      showWishlist: true,
      wishlistItems: { where: { productId: { in: productIds } }, select: { productId: true } },
    },
  });
  return { signedIn: true, enabled: user?.showWishlist ?? true, productIds: user?.wishlistItems.map(item => item.productId) ?? [] };
}

export async function getMyWishlistPreference() {
  const session = await auth();
  if (!session?.user?.id) return { signedIn: false, enabled: false };
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { showWishlist: true } });
  return { signedIn: true, enabled: user?.showWishlist ?? true };
}

export async function toggleWishlistItem(productId: string, browserAllowsTracking = false) {
  try {
    const session = await auth();
    if (!session?.user?.id) throw new Error('Please sign in to use your wishlist');
    const userId = session.user.id;
    const trackActivity = browserAllowsTracking && session.user.role !== 'admin' && await canTrackRequest();
    const [user, product, existing] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { showWishlist: true } }),
      prisma.product.findUnique({ where: { id: productId }, select: { name: true, slug: true } }),
      prisma.wishlistItem.findUnique({ where: { userId_productId: { userId, productId } } }),
    ]);
    if (!user?.showWishlist) throw new Error('Turn on favorites in your profile settings first');
    if (!product) throw new Error('Product not found');

    if (existing) {
      await prisma.$transaction([
        prisma.wishlistItem.delete({ where: { userId_productId: { userId, productId } } }),
        ...(trackActivity ? [prisma.analyticsEvent.create({ data: { type: 'wishlist_remove', path: `/product/${product.slug}`, target: product.name, sessionId: `user:${userId}`, userId, metadata: { productId } } })] : []),
      ]);
      revalidateWishlist(product.slug);
      return { success: true, isWishlisted: false, message: `${product.name} removed from your wishlist` };
    }

    await prisma.$transaction([
      prisma.wishlistItem.create({ data: { userId, productId } }),
      ...(trackActivity ? [prisma.analyticsEvent.create({ data: { type: 'wishlist_add', path: `/product/${product.slug}`, target: product.name, sessionId: `user:${userId}`, userId, metadata: { productId } } })] : []),
    ]);
    revalidateWishlist(product.slug);
    return { success: true, isWishlisted: true, message: `${product.name} added to your wishlist` };
  } catch (error) {
    return { success: false, isWishlisted: false, message: formatError(error) };
  }
}

export async function updateWishlistPreference(showWishlist: boolean) {
  try {
    const userId = await currentUserId();
    await prisma.user.update({ where: { id: userId }, data: { showWishlist } });
    revalidateWishlist();
    return { success: true, message: showWishlist ? 'Favorites are visible' : 'Favorites are hidden' };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}

export async function getMyWishlist() {
  const userId = await currentUserId();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      showWishlist: true,
      wishlistItems: { where: { product: { adHidden: false } }, orderBy: { createdAt: 'desc' }, include: { product: true } },
    },
  });
  if (!user) throw new Error('User not found');
  return { enabled: user.showWishlist, products: user.wishlistItems.map((item) => item.product) };
}
