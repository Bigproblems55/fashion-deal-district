'use server';
import { auth } from '@/auth';
import { prisma } from '@/db/prisma';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import type { Prisma } from '@/lib/generated/prisma/client';
import { claimUnshippedOrder } from '@/lib/claim-unshipped-order';
import { isBitcoinTestnetMethod } from '@/lib/bitcoin-testnet-method';
import { refundOrder } from '@/lib/order-refund';

export async function cancelOrder(id: string) {
  const user = (await auth())?.user;
  const token = (await cookies()).get('guestOrderToken')?.value;
  if (!user?.id && !token) return 'Order not found.';
  const access = user?.id ? (user.role === 'admin' ? {} : { userId: user.id }) : { guestAccessToken: token! };
  const order = await prisma.order.findFirst({ where: { id, ...access }, include: { items: true } });
  if (!order) return 'Order not found.';
  if (order.delayRefundedAt) return 'This order is already canceled.';
  if (order.isDelivered || order.shipmentTracking) return 'This order has already shipped.';
  const payment = (order.paymentResult ?? {}) as Record<string, Prisma.InputJsonValue>;
  if (payment.status === 'CAPTURING') return 'PayPal is confirming payment. Try again after confirmation.';
  if (isBitcoinTestnetMethod(order.paymentMethod)) return 'Contact support about this testnet invoice.';
  const offlineRefund = order.isPaid && Number(order.totalPrice) > 0 &&
    !['stripe', 'paypal'].includes(order.paymentMethod.toLowerCase());
  if (!order.delayRefundRequestedAt) {
    const claimed = await claimUnshippedOrder(order, {
      delayRefundRequestedAt: new Date(), paymentResult: { ...payment, automaticCancellation: !offlineRefund },
    });
    if (!claimed) return 'Order status changed. Refresh and try again.';
  } else if (!payment.automaticCancellation) return 'Support is already handling this refund.';
  try {
    if (offlineRefund) return 'Order canceled. Support will arrange your offline refund.';
    const result = await refundOrder({ id, method: order.paymentMethod, paid: order.isPaid,
      amount: Math.round(Number(order.totalPrice) * 100),
      paymentId: typeof payment.id === 'string' ? payment.id : undefined,
      refundId: typeof payment.refundId === 'string' ? payment.refundId : undefined });
    await prisma.$transaction(async tx => {
      const updated = await tx.order.updateMany({ where: { id, delayRefundedAt: null },
        data: { paymentResult: { ...payment, automaticCancellation: true, ...(result.refundId && { refundId: result.refundId }) },
          ...(result.complete && { delayRefundedAt: new Date() }) } });
      if (!updated.count || !result.complete) return;
      if (order.isPaid) for (const item of order.items)
        await tx.product.update({ where: { id: item.productId }, data: { stock: { increment: item.qty } } });
      if (order.userId) await tx.user.update({ where: { id: order.userId }, data: {
        rewardPoints: { increment: order.pointsRedeemed }, accountCredit: { increment: order.accountCreditDiscount },
      } });
    });
    return result.complete ? 'Order canceled.' : 'Order canceled. Your refund is pending.';
  } catch {
    return 'Shipment is stopped. Refund not confirmed. Retry or contact support with your order number.';
  } finally {
    revalidatePath('/order/' + id);
    revalidatePath('/admin/orders');
    revalidatePath('/user/orders');
  }
}
