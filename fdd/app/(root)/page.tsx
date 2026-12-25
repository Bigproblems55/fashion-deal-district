import type { Metadata } from 'next';
import { getSeoSettings, defaults } from '@/lib/seo-settings';
import { searchMetadata, siteOrigin } from '@/lib/seo';
import { getMyWishlistForProducts } from '@/lib/actions/wishlist.actions';
import ProductList from '@/components/shared/product/product-list';
import {
  getFeaturedProducts,
  getLatestProducts,
  getRecommendedProducts,
} from '@/lib/actions/product.actions';
import Image from 'next/image';
import Link from 'next/link';
import ViewAllProductsButton from '@/components/view-all-products-button';
import PromotionCarousel from '@/components/shared/promotion-carousel';
import ProductCarousel from '@/components/shared/product/product-carousel';
import RecommendationCarousel from '@/components/shared/product/recommendation-carousel';
import AdvertiserBanner from '@/components/advertiser-banner';
import { getCatalogPricing, getStorefrontPrices } from '@/lib/catalog-pricing';
export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSeoSettings().catch(() => defaults);
  return {
    ...searchMetadata(settings.title, settings.description, siteOrigin + '/', settings.image),
    keywords: settings.keywords.split(',').map(term => term.trim()).filter(Boolean),
    verification: {
      google: settings.google || undefined,
      other: settings.bing ? { 'msvalidate.01': settings.bing } : undefined,
    },
  };
}

const Homepage = async () =>{
  const [useBrandPrice, [latestResult, featuredResult, recommendedResult]] = await Promise.all([
    getCatalogPricing(),
    Promise.allSettled([
      getLatestProducts(),
      getFeaturedProducts(),
      getRecommendedProducts(24),
    ]),
  ]);
  const latestProducts = latestResult.status === 'fulfilled' ? latestResult.value : [];
  const featuredProducts = featuredResult.status === 'fulfilled' ? featuredResult.value : [];
  const recommendedProducts = recommendedResult.status === 'fulfilled'
    ? recommendedResult.value.map((product) => ({ ...product, ...getStorefrontPrices(product, useBrandPrice) }))
    : [];
  const featuredProduct = featuredProducts[0];
  const movingProducts = recommendedProducts.slice(0, 12);
  const selectedIds = new Set(movingProducts.map(product => product.id));
  for (const product of latestProducts) {
    if (movingProducts.length >= 12) break;
    if (!selectedIds.has(product.id)) {
      movingProducts.push({ ...product, ...getStorefrontPrices(product, useBrandPrice) });
      selectedIds.add(product.id);
    }
  }
  const wishlist = await getMyWishlistForProducts([...movingProducts, ...recommendedProducts.slice(12)].map(product => product.id))
    .catch(() => null);
  return <>
    <section className="sole-hero">
      <h1 className="sr-only">City style. Less spend.</h1>
      <Link className="sole-shop" href="/search">Shop now</Link>
    </section>
    <h2 className="district-heading">Shop by category</h2>
    <nav className="sole-categories" aria-label="Shop by category">
      {[
        { category: 'Women', href: '/search?gender=Women' },
        { category: 'Men', href: '/search?gender=Men' },
        { category: 'Denim', href: '/search?q=denim' },
      ].map(({ category, href }) => (
        <Link key={category} href={href}>
          <strong>{category} <span aria-hidden="true">→</span></strong>
        </Link>
      ))}
    </nav>
    <section id="new-arrivals"><ProductList data={latestProducts} title="New arrivals" /></section>
    <RecommendationCarousel
      products={movingProducts}
      wishlist={wishlist}
      title='More products to explore'
      description='Browse more from the collection'
      headingId='moving-product-line-heading'
      className='mb-10'
    />
    {featuredProducts.length > 0 && <ProductCarousel data={featuredProducts} />}
    <AdvertiserBanner tier='Diamond' className='mb-6' />
    <AdvertiserBanner tier='Platinum' className='mb-6' />
    {featuredProduct && (
      <section
        className='marg-homeframe mx-auto mb-10 overflow-hidden rounded-sm'
        style={{ maxWidth: `${featuredProduct.bannerWidth}px` }}
      >
        <Link href={`/product/${featuredProduct.slug}`}>
          <Image
            src={featuredProduct.banner}
            alt={`${featuredProduct.name} featured banner`}
            className='h-auto w-full object-cover object-center'
            width={featuredProduct.bannerWidth}
            height={featuredProduct.bannerHeight}
            priority
            unoptimized
          />
        </Link>
      </section>
    )}
    <AdvertiserBanner tier='Gold' className='mb-10' />
    <RecommendationCarousel products={recommendedProducts.slice(12)} wishlist={wishlist} />
    <ViewAllProductsButton />
    <PromotionCarousel />
    
  </>
  };

export default Homepage;
