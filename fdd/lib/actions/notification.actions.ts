'use server';

import { auth } from '@/auth';
import { prisma } from '@/db/prisma';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { formatError } from '@/lib/utils';

export async function getMyNotifications() {
  const session = await auth();
  if (!session?.user?.id) return { signedIn: false as const, notifications: [], unreadCount: 0, readCount: 0 };

  const [notifications, unreadCount, readCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
    prisma.notification.count({ where: { userId: session.user.id, readAt: null } }),
    prisma.notification.count({ where: { userId: session.user.id, readAt: { not: null } } }),
  ]);
  return { signedIn: true as const, notifications, unreadCount, readCount };
}

export async function markNotificationRead(id: string) {
  const session = await auth();
  if (!session?.user?.id) return;
  await prisma.notification.updateMany({
    where: { id: z.string().uuid().parse(id), userId: session.user.id, readAt: null },
    data: { readAt: new Date() },
  });
  revalidatePath('/', 'layout');
}

export async function markAllNotificationsRead() {
  const session = await auth();
  if (!session?.user?.id) return;
  await prisma.notification.updateMany({
    where: { userId: session.user.id, readAt: null },
    data: { readAt: new Date() },
  });
  revalidatePath('/', 'layout');
}

export async function deleteReadNotifications() {
  try {
    const session = await auth();
    if (!session?.user?.id) throw new Error('Sign in to delete notifications');
    await prisma.notification.deleteMany({
      where: { userId: session.user.id, readAt: { not: null } },
    });
    revalidatePath('/', 'layout');
    return { success: true, message: 'Read notifications cleared' };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}
