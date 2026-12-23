'use server';

import { randomUUID } from 'node:crypto';
import { auth } from '@/auth';
import { prisma } from '@/db/prisma';
import { formatError } from '@/lib/utils';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { calculateRewardPoints } from '@/lib/rewards';

const RETURN_WINDOW_DAYS = 30;
const returnItemSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().positive(),
  reason: z.string().trim().min(3, 'Please give a reason for each item.').max(500),
});

const requestReturnSchema = z.object({
  orderId: z.string().uuid(),
  items: z.array(returnItemSchema).min(1, 'Select at least one item to return.'),
});

export async function requestOrderReturn(input: z.infer<typeof requestReturnSchema>) {
  try {
    const session = await auth();
    if (!session?.user?.id) throw new Error('User is not authenticated');
    const parsed = requestReturnSchema.parse(input);
    const order = await prisma.order.findFirst({
      where: { id: parsed.orderId, userId: session.user.id },
      include: { items: true, returnRequest: true },
    });

    if (!order) throw new Error('Order not found');
    if (!order.isDelivered || !order.deliveredAt) throw new Error('Only delivered orders can be returned');
    if (order.returnDeclinedAt) throw new Error('You already confirmed that this order does not need a return');
    if (order.returnRequest) throw new Error('A return already exists for this order');
    const deadline = new Date(order.deliveredAt.getTime() + RETURN_WINDOW_DAYS * 86_400_000);
    if (new Date() >= deadline) throw new Error('The 30-day return window has ended');

    const requestedIds = new Set<string>();
    let refundSubtotal = 0;
    const storedItems = parsed.items.map((requested) => {
      if (requestedIds.has(requested.productId)) throw new Error('An item was selected more than once');
      requestedIds.add(requested.productId);
      const item = order.items.find((candidate) => candidate.productId === requested.productId);
      if (!item) throw new Error('A selected item is not part of this order');
      if (requested.quantity > item.qty) throw new Error(`Only ${item.qty} ${item.name} can be returned`);
      const lineSubtotal = Number(item.price) * requested.quantity;
      refundSubtotal += lineSubtotal;
      return {
        productId: item.productId,
        name: item.name,
        image: item.image,
        quantity: requested.quantity,
        unitPrice: Number(item.price).toFixed(2),
        reason: requested.reason,
        lineSubtotal: lineSubtotal.toFixed(2),
      };
    });

    const returnRequest = await prisma.returnRequest.create({
      data: {
        orderId: order.id,
        items: storedItems,
        refundSubtotal: refundSubtotal.toFixed(2),
        trackingNumber: `RET-${randomUUID().replaceAll('-', '').slice(0, 18).toUpperCase()}`,
      },
    });
    revalidatePath(`/order/${order.id}`);
    return {
      success: true,
      message: 'Return requested. An administrator will provide your return address within 24 hours.',
      returnId: returnRequest.id,
    };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}

export async function waiveOrderReturn(orderId: string) {
  try {
    const session = await auth();
    if (!session?.user?.id) throw new Error('User is not authenticated');
    const parsedOrderId = z.string().uuid().parse(orderId);
    const order = await prisma.order.findFirst({
      where: { id: parsedOrderId, userId: session.user.id },
      include: { returnRequest: true },
    });
    if (!order) throw new Error('Order not found');
    if (!order.isDelivered || !order.deliveredAt) throw new Error('The order has not been delivered');
    if (order.returnRequest) throw new Error('A return has already been requested');
    if (order.returnDeclinedAt) return { success: true, message: 'Return already marked as not needed' };
    const deadline = new Date(order.deliveredAt.getTime() + RETURN_WINDOW_DAYS * 86_400_000);
    if (new Date() >= deadline) throw new Error('The return window has already ended');

    const points = calculateRewardPoints(Number(order.itemsPrice));
    await prisma.$transaction([
      prisma.order.update({
        where: { id: order.id },
        data: { returnDeclinedAt: new Date(), rewardPointsAwardedAt: new Date() },
      }),
      prisma.user.update({
        where: { id: session.user.id },
        data: { rewardPoints: { increment: points }, newCustomerCouponEligible: false },
      }),
    ]);
    revalidatePath(`/order/${order.id}`);
    return { success: true, message: `Return closed and ${points} discount points added to your account.` };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}

export async function retryReturnShipment(orderId: string) {
  try {
    const session = await auth();
    if (!session?.user?.id) throw new Error('User is not authenticated');
    const parsedOrderId = z.string().uuid().parse(orderId);
    const request = await prisma.returnRequest.findFirst({
      where: { orderId: parsedOrderId, order: { userId: session.user.id } },
    });
    if (!request) throw new Error('Return request not found');
    if (request.status !== 'NEEDS_RESHIPMENT') throw new Error('This return is not waiting for another shipment attempt');
    if (Number(request.shippingDeduction) >= Number(request.refundSubtotal)) {
      throw new Error('The shipping deduction leaves no remaining account credit');
    }
    await prisma.returnRequest.update({
      where: { id: request.id },
      data: {
        status: 'REQUESTED',
        trackingNumber: `RET-${randomUUID().replaceAll('-', '').slice(0, 18).toUpperCase()}`,
      },
    });
    revalidatePath(`/order/${orderId}`);
    return { success: true, message: 'A new return label is ready to print.' };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}

export async function completeOrderReturn(orderId: string) {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== 'admin') throw new Error('Administrator access required');
    const parsedOrderId = z.string().uuid().parse(orderId);
    const request = await prisma.returnRequest.findUnique({
      where: { orderId: parsedOrderId },
      include: { order: true },
    });
    if (!request) throw new Error('Return request not found');
    if (!request.returnAddress) throw new Error('Add the return address before completing this return');
    if (request.status === 'CREDITED') return { success: true, message: 'Return was already credited' };
    if (request.status === 'NEEDS_RESHIPMENT') throw new Error('The package has not been reshipped');
    const credit = Number(request.refundSubtotal) - Number(request.shippingDeduction);
    if (credit < 0) throw new Error('Shipping deductions cannot exceed the return subtotal');
    const retainedSubtotal = Math.max(0, Number(request.order.itemsPrice) - Number(request.refundSubtotal));
    const earnedPoints = request.order.rewardPointsAwardedAt ? 0 : calculateRewardPoints(retainedSubtotal);
    const isFullReturn = Number(request.refundSubtotal) >= Number(request.order.itemsPrice);
    await prisma.$transaction(async (tx) => {
      await tx.returnRequest.update({ where: { id: request.id }, data: { status: 'CREDITED' } });
      await tx.order.update({ where: { id: request.orderId }, data: { rewardPointsAwardedAt: new Date() } });
      let restoreNewCustomerCoupon = false;
      if (isFullReturn) {
        const otherFinalizedPurchases = await tx.order.findMany({
          where: {
            userId: request.order.userId,
            id: { not: request.orderId },
            rewardPointsAwardedAt: { not: null },
          },
          select: {
            itemsPrice: true,
            returnDeclinedAt: true,
            returnRequest: { select: { status: true, refundSubtotal: true } },
          },
        });
        const hasOtherVerifiedPurchase = otherFinalizedPurchases.some((order) =>
          Boolean(order.returnDeclinedAt)
          || !order.returnRequest
          || order.returnRequest.status !== 'CREDITED'
          || Number(order.returnRequest.refundSubtotal) < Number(order.itemsPrice)
        );
        restoreNewCustomerCoupon = !hasOtherVerifiedPurchase;
      }
      if (!request.order.userId) throw new Error('Guest returns require administrator assistance');
      await tx.user.update({
        where: { id: request.order.userId },
        data: {
          accountCredit: { increment: credit },
          rewardPoints: { increment: earnedPoints },
          newCustomerCouponEligible: isFullReturn ? restoreNewCustomerCoupon : false,
        },
      });
    });
    revalidatePath(`/order/${orderId}`);
    return { success: true, message: `${credit.toFixed(2)} was added to the customer's account credit.` };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}

export async function provideReturnAddress(orderId: string, returnAddress: string) {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== 'admin') throw new Error('Administrator access required');
    const parsed = z.object({
      orderId: z.string().uuid(),
      returnAddress: z.string().trim().min(10, 'Enter a complete return address').max(1_000),
    }).parse({ orderId, returnAddress });
    const request = await prisma.returnRequest.findUnique({ where: { orderId: parsed.orderId } });
    if (!request) throw new Error('Return request not found');
    if (request.status === 'CREDITED') throw new Error('This return has already been credited');
    await prisma.returnRequest.update({
      where: { id: request.id },
      data: {
        returnAddress: parsed.returnAddress,
        addressProvidedAt: new Date(),
        status: request.status === 'REQUESTED' ? 'ADDRESS_READY' : request.status,
      },
    });
    revalidatePath(`/order/${orderId}`);
    revalidatePath(`/order/${orderId}/return-label`);
    return { success: true, message: 'Return address saved. The customer can now print the label and view the instructions.' };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}

export async function markReturnNeedsReshipment(orderId: string, shippingAndHandling: number) {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== 'admin') throw new Error('Administrator access required');
    const parsed = z.object({
      orderId: z.string().uuid(),
      shippingAndHandling: z.number().positive().max(10_000),
    }).parse({ orderId, shippingAndHandling });
    const request = await prisma.returnRequest.findUnique({ where: { orderId: parsed.orderId } });
    if (!request) throw new Error('Return request not found');
    if (request.status === 'CREDITED') throw new Error('This return has already been credited');
    const newDeduction = Number(request.shippingDeduction) + parsed.shippingAndHandling;
    if (newDeduction > Number(request.refundSubtotal)) throw new Error('The total deduction cannot exceed the return subtotal');
    await prisma.returnRequest.update({
      where: { id: request.id },
      data: { status: 'NEEDS_RESHIPMENT', shippingDeduction: newDeduction.toFixed(2) },
    });
    revalidatePath(`/order/${orderId}`);
    return { success: true, message: 'The customer can now choose whether to create another label.' };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}
