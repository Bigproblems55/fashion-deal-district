'use server';

import { isFootwearCategory, isCollection } from '@/lib/collection';
import { z } from 'zod';
import ProductCard from '@/components/shared/product/product-card';
import SponsoredProductPlacement from '@/components/sponsored-product-placement';
import { getAllProducts } from '@/lib/actions/product.actions';

const filters = z.object({
  query: z.string(),
  category: z.string(),
  price: z.string().regex(/^(all|\d+-\d+)$/),
  rating: z.string().regex(/^(all|[1-5])$/),
  color: z.string(),
  style: z.string(),
  gender: z.string(),
  sort: z.string(),
  mixSeed: z.string().max(64),
  page: z.number().int().positive(),
});

export type SearchFilters = z.infer<typeof filters>;

export async function loadResults(input: SearchFilters) {
  const params = filters.parse(input);
  const products = await getAllProducts(params);
  return {
    totalPages: products.totalPages,
    count: products.data.length,
    cards: (
      <>
        {!isFootwearCategory(params.category) && !isCollection(params.gender) && <SponsoredProductPlacement category={params.category} />}
        {products.data.map(product => <ProductCard key={product.id} product={product} />)}
      </>
    ),
  };
}
