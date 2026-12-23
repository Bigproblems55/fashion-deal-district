import 'server-only';
import { prisma } from '@/db/prisma';
import { Prisma } from '@/lib/generated/prisma/client';

export async function wooProducts(ids: string[]) {
  if (!ids.length) return [];
  return prisma.$queryRaw<{productId: string; shop: string; shippingCents: number}[]>`
    SELECT "productId", shop, "shippingCents" FROM "WooProduct"
    WHERE "productId" IN (${Prisma.join(ids.map(id => Prisma.sql`${id}::uuid`))})`;
}
