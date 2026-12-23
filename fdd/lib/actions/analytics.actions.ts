'use server';

import { auth } from '@/auth';
import { prisma } from '@/db/prisma';
import { revalidatePath } from 'next/cache';

export type AnalyticsSection = 'customerAnalytics' | 'pages' | 'pagesByUser' | 'referrers' | 'searches' | 'sessions' | 'clicks' | 'wishlist' | 'orders';
const analyticsSections: AnalyticsSection[] = ['customerAnalytics', 'pages', 'pagesByUser', 'referrers', 'searches', 'sessions', 'clicks', 'wishlist', 'orders'];

export async function clearAnalyticsSection(section: AnalyticsSection) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== 'admin') throw new Error('Administrator access required');
  if (!analyticsSections.includes(section)) throw new Error('Invalid analytics section');

  const clearedAt = new Date();
  await prisma.analyticsSectionClear.upsert({
    where: { section },
    create: { section, clearedAt },
    update: { clearedAt },
  });
  revalidatePath('/admin/analytics');
}
