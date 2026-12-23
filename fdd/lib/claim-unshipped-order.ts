import { prisma } from '@/db/prisma';
import type { Prisma } from './generated/prisma/client';

// Compare the exact payment snapshot under a row lock. The legacy paymentResult
// column is PostgreSQL json, which has no native equality operator.
export function claimUnshippedOrder(
  order: { id: string; isPaid: boolean; paymentResult: Prisma.JsonValue },
  data: Prisma.OrderUpdateManyMutationInput,
) {
  return prisma.$transaction(async tx => {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Order"
      WHERE id = ${order.id}::uuid AND "isPaid" = ${order.isPaid}
        AND "delayRefundRequestedAt" IS NULL AND "shipmentTracking" IS NULL
        AND NOT "isDelivered"
        AND "paymentResult"::jsonb IS NOT DISTINCT FROM
            ${order.paymentResult === null ? null : JSON.stringify(order.paymentResult)}::jsonb
      FOR UPDATE`;
    if (!rows.length) return false;
    await tx.order.update({ where: { id: order.id }, data });
    return true;
  });
}
