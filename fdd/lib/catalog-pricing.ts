import { cache } from 'react';
import { prisma } from '@/db/prisma';
import { withPrismaRetry } from '@/db/prisma-retry';

export const getCatalogPricing = cache(async () => {
  try {
    const settings = await withPrismaRetry(() =>
      prisma.catalogPricing.findUnique({ where: { id: 1 } }),
    );
    return settings?.useBrandPrice ?? false;
  } catch (error) {
    // Brand pricing is optional. Keep carts and product pages usable if the
    // settings lookup has a temporary database/schema problem.
    console.error('Catalog pricing lookup failed; using regular prices.', error);
    return false;
  }
});

type CatalogProductPrices = {
  price: string;
  brandPrice?: string | null;
  salePrice?: string | null;
};

export function getStorefrontPrices(product: CatalogProductPrices, useBrandPrice: boolean) {
  // The sale editor saves the pre-discount amount in price, independent of brand pricing.
  const { salePrice } = product;
  if (salePrice && Number(salePrice) > 0 && Number(salePrice) < Number(product.price)) {
    return { price: product.price, salePrice, unitPrice: salePrice };
  }
  const price = useBrandPrice ? product.brandPrice ?? product.price : product.price;
  return { price, salePrice: null, unitPrice: price };
}
