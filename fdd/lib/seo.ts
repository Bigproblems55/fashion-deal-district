import type { Metadata } from 'next';
import { APP_NAME, SERVER_URL } from './constants';

export const siteOrigin = new URL(SERVER_URL).origin;
export const productUrl = (slug: string) =>
  siteOrigin + '/product/' + encodeURIComponent(slug);

export function searchMetadata(
  title: string,
  description: string,
  url: string,
  image?: string,
): Metadata {
  const images = image ? [new URL(image, siteOrigin).href] : undefined;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      images,
      siteName: APP_NAME,
      type: 'website',
    },
    twitter: { card: 'summary_large_image', title, description, images },
  };
}

type ProductInfo = {
  name: string;
  slug: string;
  description: string;
  brand: string;
  images: string[];
  seoTitle?: string | null;
  seoDescription?: string | null;
  stock: number;
  rating: string;
  numReviews: number;
  id: string;
};

export function productMetadata(product: ProductInfo) {
  const text = product.description
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const summary =
    text.length > 160 ? text.slice(0, 159).replace(/\s+\S*$/, '') + '…' : text;
  return searchMetadata(
    product.seoTitle || product.name + ' | ' + APP_NAME,
    product.seoDescription || summary || product.name,
    productUrl(product.slug),
    product.images[0],
  );
}

export function productJson(
  product: ProductInfo,
  price: string,
  salePrice: string | null,
) {
  const url = productUrl(product.slug);
  const rating = Number(product.rating);
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    url,
    sku: product.id,
    image: product.images.map((image) => new URL(image, siteOrigin).href),
    brand: /^cj\s*dropshipping$/i.test(product.brand.trim())
      ? undefined
      : { '@type': 'Brand', name: product.brand },
    aggregateRating:
      product.numReviews > 0 && rating > 0
        ? {
            '@type': 'AggregateRating',
            ratingValue: rating,
            reviewCount: product.numReviews,
          }
        : undefined,
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: 'USD',
      price: salePrice ?? price,
      availability:
        'https://schema.org/' + (product.stock > 0 ? 'InStock' : 'OutOfStock'),
      priceSpecification: salePrice
        ? {
            '@type': 'UnitPriceSpecification',
            priceType: 'https://schema.org/StrikethroughPrice',
            priceCurrency: 'USD',
            price,
          }
        : undefined,
    },
  }).replace(/</g, '\\u003c');
}
