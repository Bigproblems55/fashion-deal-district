'use server';

import { auth } from '@/auth';
import { prisma } from '@/db/prisma';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { shipmentState } from '@/lib/shipment';
import { isBitcoinTestnetMethod } from '@/lib/bitcoin-testnet-method';

export async function changeShipment(id: string, form: FormData) {
  const user = (await auth())?.user;
  const admin = user?.role === 'admin';
  const token = (await cookies()).get('guestOrderToken')?.value;
  if (!user?.id && !token) throw new Error('Order access required');
  const access = user?.id ? { userId: user.id } : { guestAccessToken: token! };
  const order = await prisma.order.findFirst({
    where: { id, ...(admin ? {} : access), isPaid: true, isDelivered: false, shipmentTracking: null },
  });
  if (!order || isBitcoinTestnetMethod(order.paymentMethod)) {
    revalidatePath(`/order/${id}`);
    return;
  }

  const now = new Date();
  const { overdue, canExtend } = shipmentState(order, now);
  const action = form.get('action');
  const tracking = String(form.get('tracking') ?? '').trim();
  // Match the displayed state so simultaneous choices and dispatch cannot both succeed.
  const where = {
    id, ...(admin ? {} : access), isPaid: true, isDelivered: false, shipmentTracking: null,
    delayRefundRequestedAt: order.delayRefundRequestedAt, delayRefundedAt: null,
    shippingExtendedAt: order.shippingExtendedAt,
  };
if ((order.paymentResult as { automaticCancellation?: boolean } | null)?.automaticCancellation) return;
  if (order.delayRefundRequestedAt) {
    if (admin && action === 'refunded' && form.has('confirmed')) {
      await prisma.order.updateMany({ where, data: { delayRefundedAt: now } });
    }
  } else if (admin && action === 'ship' && tracking && tracking.length <= 100) {
    await prisma.order.updateMany({ where, data: { shipmentTracking: tracking } });
  } else if (!admin && action === 'extend' && canExtend) {
    await prisma.order.updateMany({ where, data: { shippingExtendedAt: now } });
  } else if (!admin && action === 'refund' && overdue) {
    await prisma.order.updateMany({ where, data: { delayRefundRequestedAt: now } });
  }
  revalidatePath(`/order/${id}`);
  revalidatePath('/user/orders');
  revalidatePath('/admin/orders');
}
