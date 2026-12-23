import type { MetadataRoute } from 'next';
import { prisma } from '@/db/prisma';
import { productUrl, siteOrigin } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await prisma.product.findMany({
    where: { adHidden: false },
    select: { slug: true },
    orderBy: { slug: 'asc' },
  });
  return [
    ...['/', '/faq', '/contact-us', '/legal-policies', '/advertise'].map(
      (path) => ({ url: siteOrigin + path }),
    ),
    ...products.map(({ slug }) => ({ url: productUrl(slug) })),
  ];
}
