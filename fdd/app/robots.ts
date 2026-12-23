import type { MetadataRoute } from 'next';
import { siteOrigin } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/admin/',
        '/api/',
        '/user/',
        '/order/',
        '/cart',
        '/payment-method',
        '/place-order',
        '/shipping-address',
        '/advertiser/',
      ],
    },
    sitemap: siteOrigin + '/sitemap.xml',
  };
}
