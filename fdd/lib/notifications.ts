import { prisma } from '@/db/prisma';

type NotificationInput = {
  userId: string;
  type: string;
  title: string;
  message: string;
  link?: string;
};

export async function createNotification(input: NotificationInput) {
  return prisma.notification.create({ data: input });
}

export async function notifyProductFollowers({
  productId,
  type,
  title,
  message,
  link,
}: Omit<NotificationInput, 'userId'> & { productId: string }) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: {
      wishlistItems: { select: { userId: true } },
      productViews: { select: { userId: true } },
      orderItems: { where: { order: { userId: { not: null } } }, select: { order: { select: { userId: true } } } },
    },
  });
  if (!product) return;

  const userIds = new Set<string>([
    ...product.wishlistItems.map((item) => item.userId),
    ...product.productViews.map((view) => view.userId),
    ...product.orderItems.flatMap((item) => item.order.userId ? [item.order.userId] : []),
  ]);
  if (!userIds.size) return;

  await prisma.notification.createMany({
    data: [...userIds].map((userId) => ({ userId, type, title, message, link })),
  });
}
