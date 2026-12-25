'use client';

import CartArtwork from './cart-artwork';
import WishlistButton from './wishlist-button';
import Autoplay from 'embla-carousel-autoplay';
import Image from 'next/image';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/components/ui/carousel';
import SalePrice from './sale-price';

type Recommendation = {
  id: string;
  name: string;
  slug: string;
  brand: string;
  category: string;
  images: string[];
  stock: number;
  price: string | number;
  salePrice?: string | number | null;
};

type RecommendationCarouselProps = {
  products: Recommendation[];
  wishlist: { signedIn: boolean; enabled: boolean; productIds: string[] } | null;
  vertical?: boolean;
  title?: string;
  description?: string;
  headingId?: string;
  className?: string;
};

export default function RecommendationCarousel({
  products,
  wishlist,
  vertical = false,
  title = 'Recommended for you',
  description = 'A personalized mix inspired by your purchases, favorites, and most-viewed products',
  headingId = 'recommended-products-heading',
  className = 'my-12',
}: RecommendationCarouselProps) {
  const [autoplay] = useState(() => Autoplay({ delay: 4500, stopOnInteraction: false, stopOnMouseEnter: true }));
  const plugins = useMemo(() => [autoplay], [autoplay]);

  if (products.length === 0) return null;

  return (
    <section className={`${className} rounded-xl border bg-muted/30 ${vertical ? "p-2 pb-12" : "px-6 py-8 sm:px-10"}`} aria-labelledby={headingId}>
      <div className={vertical ? "mb-12 pt-2 text-center" : "mb-6"}>
        <h2 id={headingId} className={vertical ? "text-base font-semibold" : "h2-bold"}>{title}</h2>
        {!vertical && <p className="text-sm text-muted-foreground">
          {description}
        </p>}
      </div>
      <Carousel orientation={vertical ? 'vertical' : 'horizontal'} opts={{ align: 'start', loop: products.length > (vertical ? 2 : 4) }} plugins={plugins}>
        <CarouselContent className={vertical ? 'h-80 md:h-[40rem]' : undefined}>
          {products.map((product) => {
            const showBrand = !/^cj\s*dropshipping$/i.test(product.brand.trim());
            return (
              <CarouselItem key={product.id} className={vertical ? 'relative min-h-0 basis-full md:basis-1/2' : 'relative basis-full sm:basis-1/2 lg:basis-1/3 xl:basis-1/4 2xl:basis-1/5'}>
                <Link data-analytics-target={product.name} href={`/product/${product.slug}`} className={`group h-full overflow-hidden rounded-lg border bg-background shadow-sm transition-shadow hover:shadow-md ${vertical ? 'flex flex-col' : 'block'}`}>
                  <div className={`relative overflow-hidden bg-white ${vertical ? 'min-h-0 flex-1' : 'aspect-square'}`}>
                    <Image
                      src={product.images[0] || '/images/screen.png'}
                      alt={product.name}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                      className="object-contain transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className={vertical ? 'space-y-1 p-2 wrap-anywhere' : 'space-y-2 p-4'}>
                    {!vertical && showBrand && <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{product.brand}</p>}
                    <h3 className="line-clamp-2 min-h-10 text-sm font-medium">{product.name}</h3>
                    <div className="flex flex-wrap items-end justify-between gap-2">
                      {!vertical && <span className="text-xs text-muted-foreground">{product.category}</span>}
                      <SalePrice price={product.price} salePrice={product.salePrice} className="text-base" />
                    </div>
                    {product.stock <= 0 ? (
                      <span className="text-sm text-destructive">Out of stock (0)</span>
                    ) : <>
                      <span className="text-sm">{product.stock} in stock</span>
                      <CartArtwork />
                    </>}
                  </div>
                </Link>
                {wishlist && (
                  <WishlistButton
                    productId={product.id}
                    initialValue={wishlist.productIds.includes(product.id)}
                    signedIn={wishlist.signedIn}
                    enabled={wishlist.enabled}
                    className={`absolute right-2 z-10 bg-background/90 ${vertical ? 'top-6' : 'top-2'}`}
                  />
                )}
              </CarouselItem>
            );
          })}
        </CarouselContent>
        <CarouselPrevious className={vertical ? '-top-10' : 'left-1'} />
        <CarouselNext className={vertical ? '-bottom-10' : 'right-1'} />
      </Carousel>
    </section>
  );
}
