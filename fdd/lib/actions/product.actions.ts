'use server';
import { footwearFilters } from '@/lib/footwear-filters';
import { isEproloProduct } from '@/lib/eprolo';
import { plainSupplierText, publicSpecifications, splitSpecifications, supplierImages } from '@/lib/product-specifications';
import { eproloDetails } from '@/lib/eprolo-details.mjs';
import { footwearCategory, isCollection, type Collection } from '@/lib/collection';
import { requireAdmin } from '@/lib/auth-guard';
import { cache } from 'react';
import { alternateCategories, availableFirstPage } from '@/lib/product-mix';
import { prisma } from '@/db/prisma';
import { convertToPlainObject, formatError } from '../utils';
import { LATEST_PRODUCTS_LIMIT } from '../constants';
import { insertProductSchema, updateProductSchema } from '../validators';
import { revalidatePath } from 'next/cache';
import { PRODUCT_PAGE_SIZE } from '../constants';
import z from 'zod';
import { Prisma } from '../generated/prisma/client';
import { auth } from '@/auth';
import { notifyProductFollowers } from '@/lib/notifications';
import { withPrismaRetry } from '@/db/prisma-retry';
import { getCatalogPricing, getStorefrontPrices } from '@/lib/catalog-pricing';

function normalizeBannerPath(banner: string | null) {
  if (
    banner &&
    !banner.startsWith('/') &&
    !banner.startsWith('http://') &&
    !banner.startsWith('https://')
  ) {
    return `/images/${banner}`;
  }

  return banner;
}

function publicProductDescription(description: string) {
  return plainSupplierText(description)
    .replace(/\s*\(supplier\s+sku\s*:\s*[^)]*\)/gi, '')
    .replace(/\s*supplier\s+sku\s*:\s*[^.\n]+\.?/gi, '')
    .replace(/\s+([.,])/g, '$1')
    .trim();
}

async function productsInOrder(ids: string[]) {
  if (!ids.length) return [];
  const products = await withPrismaRetry(() => prisma.product.findMany({ where: { adHidden: false, id: { in: ids } } }));
  const byId = new Map(products.map(product => [product.id, product]));
  return ids.flatMap(id => {
    const product = byId.get(id);
    return product ? [product] : [];
  });
}

const homeCandidates = cache(() => withPrismaRetry(() => prisma.product.findMany({
  where: { adHidden: false },
  select: { id: true, category: true, brand: true, rating: true, stock: true },
  orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
})));

const latestSelection = cache(async () => {
  const products = await homeCandidates();
  const categoryOrder = new Map(shuffle([...new Set(products.map(p => p.category))]).map((name, i) => [name, i]));
  const grouped = [...products].sort((a, b) => categoryOrder.get(a.category)! - categoryOrder.get(b.category)!);
  const mixed = alternateCategories(grouped);
  return [...mixed.filter(p => p.stock > 0), ...mixed.filter(p => p.stock <= 0)].slice(0, LATEST_PRODUCTS_LIMIT);
});

export async function getLatestProducts() {
  const latest = await latestSelection();
  return convertToPlainObject(await productsInOrder(latest.map(p => p.id)));
}

const RECOMMENDATION_LIMIT = 12;
const MAX_RECOMMENDATION_LIMIT = 24;

function shuffle<T>(items: T[]) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

// Prefer unseen products that share a shopper's brands/categories while keeping
// a small number of purchases, favorites, and top-viewed products in the mix.
export async function getRecommendedProducts(limit = RECOMMENDATION_LIMIT) {
  const session = await auth();
  const take = Math.min(MAX_RECOMMENDATION_LIMIT, Math.max(10, Math.floor(limit)));
  const candidates = await homeCandidates();
  const latest = new Set((await latestSelection()).map(p => p.id));
  const available = candidates.filter(p => p.stock > 0);
  const fresh = available.filter(p => !latest.has(p.id));
  // Reuse available arrivals rather than recommending sold-out alternatives.
  const products = fresh.length >= take ? fresh : [
    ...fresh,
    ...available.filter(p => latest.has(p.id)).slice(0, take - fresh.length),
    ...candidates.filter(p => p.stock <= 0 && !latest.has(p.id)).slice(0, Math.max(0, take - available.length)),
  ];
  const randomMix = async () => {
    const selection = alternateCategories(shuffle(products)).slice(0, take);
    return convertToPlainObject(await productsInOrder(selection.map(p => p.id)));
  };
  if (!session?.user?.id) return randomMix();

  let shopper;
  try {
    shopper = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        showViewedProducts: true,
        showWishlist: true,
        productViews: {
          orderBy: [{ viewCount: 'desc' }, { lastViewedAt: 'desc' }],
          take: 5,
          select: { productId: true, viewCount: true, product: { select: { brand: true, category: true } } },
        },
        wishlistItems: {
          select: { productId: true, product: { select: { brand: true, category: true } } },
        },
        orders: {
          where: { isPaid: true },
          select: {
            items: { select: { productId: true, product: { select: { brand: true, category: true } } } },
          },
        },
      },
    });
  } catch {
    return randomMix();
  }

  if (!shopper) return randomMix();

  const brandWeights = new Map<string, number>();
  const categoryWeights = new Map<string, number>();
  const familiarIds = new Set<string>();
  const addSignal = (product: { brand: string; category: string }, weight: number) => {
    brandWeights.set(product.brand, (brandWeights.get(product.brand) ?? 0) + weight);
    categoryWeights.set(product.category, (categoryWeights.get(product.category) ?? 0) + weight);
  };

  for (const order of shopper.orders) {
    for (const item of order.items) {
      familiarIds.add(item.productId);
      addSignal(item.product, 4);
    }
  }
  if (shopper.showWishlist) {
    for (const item of shopper.wishlistItems) {
      familiarIds.add(item.productId);
      addSignal(item.product, 3);
    }
  }
  if (shopper.showViewedProducts) {
    for (const view of shopper.productViews) {
      familiarIds.add(view.productId);
      addSignal(view.product, 2 + Math.min(view.viewCount, 5));
    }
  }

  const ranked = products
    .map((product) => ({
      product,
      score:
        (brandWeights.get(product.brand) ?? 0) * 3 +
        (categoryWeights.get(product.category) ?? 0) * 2 +
        Number(product.rating) +
        Math.random(),
    }))
    .sort((a, b) => b.score - a.score);
  const rankedProducts = ranked.map(entry => entry.product);
  const familiar = alternateCategories(rankedProducts.filter(p => familiarIds.has(p.id)));
  const familiarLimit = Math.min(familiar.length, 3, Math.floor(take * 0.25));
  const unseen = alternateCategories(rankedProducts.filter(p => !familiarIds.has(p.id)));
  const selected = unseen.slice(0, take - familiarLimit);
  selected.push(...familiar.slice(0, take - selected.length));
  const ordered = alternateCategories(shuffle(selected));
  return convertToPlainObject(await productsInOrder(ordered.map(p => p.id)));
}

// Get single product by it's slug
export async function getProductBySlug(slug: string){
    const product = await withPrismaRetry(() => prisma.product.findUnique({
        where: { slug, adHidden: false },
        omit: { specifications: false },
    }));

    if (!product) return null;

    const { specImages } = splitSpecifications(product.specifications);
    const eprolo = isEproloProduct(product.specifications);
    const details = eprolo ? eproloDetails(product.description) : null;
    return {
      ...product,
      specifications: { ...publicSpecifications(product.specifications), ...details?.specifications },
      eprolo,
      specImages: eprolo ? [...specImages, ...supplierImages({description:product.description})] : specImages,
      description: publicProductDescription(details?.description ?? product.description),
      banner: normalizeBannerPath(product.banner),
      pageFeaturedBanner: normalizeBannerPath(product.pageFeaturedBanner),
    };
}

// Get a single product by its ID
export async function getProductById(id: string) {
  await requireAdmin();
  const product = await prisma.product.findUnique({
    omit: { specifications: false },
    where: { id },
  });

  if (!product) return null;

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    seoTitle: product.seoTitle ?? '',
    seoDescription: product.seoDescription ?? '',
    supplierSku: product.supplierSku,
    cjId: splitSpecifications(product.specifications).cjId,
    eprolo: isEproloProduct(product.specifications),
    category: product.category,
    brand: product.brand,
    color: product.color,
    style: product.style,
    gender: product.gender,
    description: product.description,
    stock: product.stock,
    originalPrice: product.originalPrice?.toString() ?? product.price.toString(),
    images: product.images,
    isFeatured: product.isFeatured,
    banner: normalizeBannerPath(product.banner),
    pageFeaturedBanner: normalizeBannerPath(product.pageFeaturedBanner),
    bannerWidth: product.bannerWidth,
    bannerHeight: product.bannerHeight,
    pageFeaturedBannerWidth: product.pageFeaturedBannerWidth,
    pageFeaturedBannerHeight: product.pageFeaturedBannerHeight,
    price: product.price.toString(),
    salePrice: product.salePrice?.toString() ?? null,
  };
}

const updateProductSaleSchema = z.object({
  productId: z.string().uuid(),
  originalPrice: z.coerce.number().positive('Original price must be greater than zero'),
  salePrice: z.coerce.number().min(0, 'Sale price cannot be negative'),
}).refine((data) => data.salePrice === 0 || data.salePrice < data.originalPrice, {
  message: 'Sale price must be lower than the original price',
  path: ['salePrice'],
});

const updateProductPriceSchema = z.object({
  productId: z.string().uuid(),
  price: z.coerce.number().positive('Price must be greater than zero'),
});

export async function updateProductPrice(input: z.infer<typeof updateProductPriceSchema>) {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== 'admin') throw new Error('Administrator access required');
    const data = updateProductPriceSchema.parse(input);
    const useBrandPrice = await getCatalogPricing();
    const previous = await prisma.product.findUnique({
      where: { id: data.productId },
      select: { price: true, brandPrice: true, salePrice: true, originalPrice: true },
    });
    if (!previous) throw new Error('Product not found');
    if (data.price < Number(previous.originalPrice)) {
      throw new Error(`Does not cover supplier cost. Original price: $${Number(previous.originalPrice).toFixed(2)}`);
    }
    if (previous.salePrice && data.price <= Number(previous.salePrice)) {
      throw new Error('Regular price must be greater than the current sale price');
    }
    const product = await prisma.product.update({
      where: { id: data.productId },
      data: { price: data.price.toFixed(2) },
      select: { name: true, slug: true, price: true, brandPrice: true, salePrice: true },
    });
    const previousPrice = Number(getStorefrontPrices(previous, useBrandPrice).unitPrice);
    const currentPrice = Number(getStorefrontPrices(product, useBrandPrice).unitPrice);
    if (currentPrice < previousPrice) {
      await notifyProductFollowers({
        productId: data.productId,
        type: 'price_drop',
        title: 'Price drop',
        message: `${product.name} dropped from $${previousPrice.toFixed(2)} to $${currentPrice.toFixed(2)}.`,
        link: `/product/${product.slug}`,
      });
    }
    revalidatePath('/');
    revalidatePath('/search');
    revalidatePath('/admin/products');
    revalidatePath(`/product/${product.slug}`);
    return { success: true, message: 'Product price updated' };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}

export async function updateProductSale(input: z.infer<typeof updateProductSaleSchema>) {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== 'admin') throw new Error('Administrator access required');
    const data = updateProductSaleSchema.parse(input);
    const useBrandPrice = await getCatalogPricing();
    const previous = await prisma.product.findUnique({
      where: { id: data.productId },
      select: { price: true, brandPrice: true, salePrice: true, originalPrice: true },
    });
    if (!previous) throw new Error('Product not found');
    if (data.originalPrice < Number(previous.originalPrice)) {
      throw new Error(`Does not cover supplier cost. Original price: $${Number(previous.originalPrice).toFixed(2)}`);
    }
    if (data.salePrice !== 0 && data.salePrice < Number(previous.originalPrice)) {
      throw new Error(`Does not cover supplier cost. Original price: $${Number(previous.originalPrice).toFixed(2)}`);
    }
    const product = await prisma.product.update({
      where: { id: data.productId },
      data: {
        price: data.originalPrice.toFixed(2),
        salePrice: data.salePrice === 0 ? null : data.salePrice.toFixed(2),
      },
      select: { name: true, slug: true, price: true, brandPrice: true, salePrice: true },
    });
    const previousPrice = Number(getStorefrontPrices(previous, useBrandPrice).unitPrice);
    const currentPrice = Number(getStorefrontPrices(product, useBrandPrice).unitPrice);
    if (currentPrice < previousPrice) {
      await notifyProductFollowers({
        productId: data.productId,
        type: 'price_drop',
        title: 'Price drop',
        message: `${product.name} dropped from $${previousPrice.toFixed(2)} to $${currentPrice.toFixed(2)}.`,
        link: `/product/${product.slug}`,
      });
    }
    revalidatePath('/');
    revalidatePath('/search');
    revalidatePath('/admin/products');
    revalidatePath(`/product/${product.slug}`);
    return { success: true, message: data.salePrice === 0 ? 'Product price updated and sale removed' : 'Sale price updated' };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}

// Get featured products that have a banner
export async function getFeaturedProducts() {
  const products = await prisma.product.findMany({
    where: {
      adHidden: false,
      isFeatured: true,
      banner: { not: null },
    },
    orderBy: { createdAt: 'desc' },
    take: 3,
  });

  return products
    .filter((product) => product.banner)
    .map((product) => ({
      id: product.id,
      name: product.name,
      slug: product.slug,
      banner: normalizeBannerPath(product.banner) as string,
      bannerWidth: product.bannerWidth,
      bannerHeight: product.bannerHeight,
    }));
}

// Create a product
export async function createProduct(data: z.infer<typeof insertProductSchema>) {
  try {
    await requireAdmin();
    const product = insertProductSchema.parse(data);
    await prisma.product.create({ data: { ...product, originalPrice: product.price } });

    revalidatePath('/admin/products');
    revalidatePath('/');

    return {
      success: true,
      message: 'Product created successfully',
    };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}

// Update a product
export async function updateProduct(data: z.infer<typeof updateProductSchema>) {
  try {
    await requireAdmin();
    const product = updateProductSchema.parse(data);
    const productExists = await prisma.product.findFirst({
      where: { id: product.id },
    });

    if (!productExists) throw new Error('Product not found');

    const updated = await prisma.product.update({
      where: { id: product.id },
      data: product,
    });

    if (productExists.stock <= 0 && product.stock > 0) {
      await notifyProductFollowers({
        productId: product.id,
        type: 'restock',
        title: 'Back in stock',
        message: `${product.name} is available again.`,
        link: `/product/${product.slug}`,
      });
    }
    const useBrandPrice = await getCatalogPricing();
    const previousPrice = Number(getStorefrontPrices(productExists, useBrandPrice).unitPrice);
    const currentPrice = Number(getStorefrontPrices(updated, useBrandPrice).unitPrice);
    if (currentPrice < previousPrice) {
      await notifyProductFollowers({
        productId: product.id,
        type: 'price_drop',
        title: 'Price drop',
        message: `${product.name} dropped from $${previousPrice.toFixed(2)} to $${currentPrice.toFixed(2)}.`,
        link: `/product/${product.slug}`,
      });
    }

    revalidatePath('/admin/products');
    revalidatePath('/');
    revalidatePath(`/product/${product.slug}`);

    return {
      success: true,
      message: 'Product updated successfully',
    };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}
// Imported stock often has only the default Unisex tag. Whole-word matches
// keep "men" distinct from "women"; the title takes precedence over category.
const collectionFilter = cache(async (gender: Collection): Promise<Prisma.ProductWhereInput> => {
  const men = String.raw`\m(men|mens|man|male|gentlemen)\M`;
  const women = String.raw`\m(women|womens|woman|female|ladies|lady)\M`;
  const kids = String.raw`\m(kids?|children|child|babies|baby|toddlers?|infants?|newborns?|boys|girls|youth|boy's|girl's)\M`;
  const audience = gender === 'Men' ? men : women;
  const opposite = gender === 'Men' ? women : men;
  const match = gender === 'Kids'
    ? Prisma.sql`(name || ' ' || category) ~* ${kids}`
    : Prisma.sql`(name || ' ' || category) !~* ${kids}
        AND name !~* ${opposite}
        AND (name ~* ${audience} OR (category ~* ${audience} AND category !~* ${opposite}))`;
  const rows = await prisma.$queryRaw<{ id: string }[]>`SELECT id FROM "Product"
    WHERE NOT "adHidden" AND (gender = ${gender} OR (gender = 'Unisex' AND (${match})))`;
  return { id: { in: rows.map(row => row.id) } };
});

const getCachedCategories = cache(async (gender?: string) => prisma.product.groupBy({
    where: isCollection(gender) ? await collectionFilter(gender) : {},
    by: ['category'],
    _count: true
  }));

// Keep shared navigation available during a transient remote database failure.
export async function getAllCategories(gender?: string) {
  try {
    return await getCachedCategories(gender);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Category lookup failed';
    console.warn(`Unable to load product categories: ${message}`);
    return [];
  }
}

export async function getProductSearchFilters() {
  const [colors, styles, genders] = await Promise.all([
    prisma.product.groupBy({ by: ['color'], orderBy: { color: 'asc' } }),
    prisma.product.groupBy({ by: ['style'], orderBy: { style: 'asc' } }),
    prisma.product.groupBy({ by: ['gender'], orderBy: { gender: 'asc' } }),
  ]);
  return {
    colors: colors.map(({ color }) => color),
    styles: styles.map(({ style }) => style),
    genders: genders.map(({ gender }) => gender),
  };
}
// Get featured products
export async function getFeaturedProduct(){
  const data = await withPrismaRetry(() => prisma.product.findMany({
    where: { adHidden: false, isFeatured: true },
    orderBy: { createdAt: 'desc' },
    take: 4,
  }));
  return convertToPlainObject(data);
}
// Get all products
export async function getAllProducts({
  query,
  limit = PRODUCT_PAGE_SIZE,
  page,
  category,
  price,
  rating,
  sort,
  mixSeed = 'catalog',
  color,
  style,
  gender,
}: {
  query: string;
  limit?: number;
  page: number;
  category?: string;
  price?: string;
  rating?: string;
  sort?: string;
  mixSeed?: string;
  color?: string;
  style?: string;
  gender?: string;
}) {
  // Query filter
  const queryFilter: Prisma.ProductWhereInput =
    query?.trim().toLowerCase() === 'denim'
      ? { name: { contains: 'denim', mode: 'insensitive' } }
      : query && query !== 'all'
      ? { OR: ['name', 'brand', 'category', 'color', 'style', 'gender'].map((field) => ({
          [field]: { contains: query, mode: 'insensitive' },
        })) as Prisma.ProductWhereInput[] }
      : {};

  // Category filter
  const footwear = footwearCategory(category);
  const categoryFilter = footwear
    ? { AND: [footwearFilters[footwear]] }
    : category && category !== 'all' ? { category } : {};
  const attributeFilters: Prisma.ProductWhereInput = {
    ...(color && color !== 'all' ? { color } : {}),
    ...(style && style !== 'all' ? { style } : {}),
    ...(isCollection(gender) ? await collectionFilter(gender) : gender && gender !== 'all' ? { gender } : {}),
  };

  // Price filter
  const priceFilter: Prisma.ProductWhereInput =
    price && price !== 'all'
      ? {
          price: {
            gte: Number(price.split('-')[0]),
            lte: Number(price.split('-')[1]),
          },
        }
      : {};

  // Rating filter
  const ratingFilter =
    rating && rating !== 'all'
      ? {
          rating: {
            gte: Number(rating),
          },
        }
      : {};

  const filters = { adHidden: false, ...queryFilter, ...categoryFilter, ...ratingFilter, ...attributeFilters };
  const orderBy: Prisma.ProductOrderByWithRelationInput = sort === 'lowest'
    ? { price: 'asc' }
    : sort === 'highest'
    ? { price: 'desc' }
    : sort === 'rating'
    ? { rating: 'desc' }
    : sort === 'popularity'
    ? { productViews: { _count: 'desc' } }
    : { createdAt: 'desc' };
  const priceSort = sort === 'lowest' || sort === 'highest';
  const offset = (page - 1) * limit;
  const useBrandPrice = Boolean(priceFilter.price || priceSort) && await getCatalogPricing();
  if (sort === 'mixed' || useBrandPrice) {
    const candidates = await withPrismaRetry(() => prisma.product.findMany({
      where: filters,
      orderBy: priceSort || sort === 'mixed' ? { id: 'asc' } : orderBy,
      select: { id: true, category: true, stock: true, price: true, salePrice: true, brandPrice: true },
    }));
    const [min, max] = priceFilter.price && price ? price.split('-').map(Number) : [-Infinity, Infinity];
    const priced = candidates.map((product) => ({
      id: product.id,
      category: product.category,
      stock: product.stock,
      price: Number(useBrandPrice ? getStorefrontPrices(product, true).unitPrice : product.price),
    })).filter(({ price }) => price >= min && price <= max);
    if (priceSort) priced.sort((a, b) => sort === 'lowest' ? a.price - b.price : b.price - a.price);
    const selection = sort === 'mixed'
      ? availableFirstPage(priced, limit, page, mixSeed)
      : priced.slice(offset, offset + limit);
    return {
      data: await productsInOrder(selection.map(product => product.id)),
      totalPages: Math.ceil(priced.length / limit),
    };
  }

  const where = { ...filters, ...priceFilter };
  const data = await withPrismaRetry(() => prisma.product.findMany({
    where,
    orderBy,
    skip: offset,
    take: limit,
  }));

  const dataCount = await withPrismaRetry(() => prisma.product.count({ where }));

  return {
    data,
    totalPages: Math.ceil(dataCount / limit),
  };
}

// Delete a product
export async function deleteProduct(id: string) {
  try {
    const productExists = await prisma.product.findFirst({
      where: { id },
    });

    if (!productExists) throw new Error('Product not found');

    await prisma.product.delete({ where: { id } });

    revalidatePath('/admin/products');
    revalidatePath('/');

    return {
      success: true,
      message: 'Product deleted successfully',
    };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}

