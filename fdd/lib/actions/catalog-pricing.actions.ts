'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '@/db/prisma';
import { requireAdmin } from '@/lib/auth-guard';
import { formatError } from '@/lib/utils';

const brandPriceInput = z.object({
  productId: z.string().uuid(),
  price: z.string().trim().regex(/^(?:\d{1,10}(?:\.\d{1,2})?|)$/, 'Enter a price with up to two decimal places'),
});

export async function updateProductBrandPrice(input: z.input<typeof brandPriceInput>) {
  await requireAdmin();
  try {
    const { productId, price } = brandPriceInput.parse(input);
    if (price && Number(price) <= 0) throw new Error('Brand Price must be greater than zero');
    const result = await prisma.product.updateMany({
      where: { id: productId, ...(price && { originalPrice: { lte: price } }) },
      data: { brandPrice: price || null },
    });
    if (!result.count) throw new Error('Product unavailable or Brand Price is below the original cost');
    revalidatePath('/', 'layout');
    return { success: true, message: price ? 'Brand Price saved' : 'Brand Price cleared' };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}

export async function setCatalogPriceSource(source: 'price' | 'brandPrice') {
  await requireAdmin();
  if (source !== 'price' && source !== 'brandPrice') throw new Error('Invalid price source');
  const useBrandPrice = source === 'brandPrice';
  await prisma.catalogPricing.upsert({
    where: { id: 1 },
    create: { id: 1, useBrandPrice },
    update: { useBrandPrice },
  });
  revalidatePath('/', 'layout');
}
