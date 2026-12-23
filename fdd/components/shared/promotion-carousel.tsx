'use client';

import { useState } from 'react';
import Image from 'next/image';
import Autoplay from 'embla-carousel-autoplay';
import {
  Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious,
} from '@/components/ui/carousel';

const offers = [
  { src: '/images/15percentoff.webp', alt: '15% off promotion' },
  { src: '/images/first100get20.webp', alt: 'First 100 customers get 20% off' },
  { src: '/images/grandopening.webp', alt: 'Sole Shoe Footwear grand opening' },
];

export default function PromotionCarousel() {
  const [plugins] = useState(() => [Autoplay({
    delay: 6000,
    stopOnMouseEnter: true,
    stopOnInteraction: true,
    breakpoints: { '(prefers-reduced-motion: reduce)': { active: false } },
  })]);

  return (
    <Carousel
      aria-label="Store promotions"
      className="mx-auto mt-10 max-w-4xl"
      opts={{ loop: true }}
      plugins={plugins}
    >
      <CarouselContent>
        {offers.map(({ src, alt }) => (
          <CarouselItem key={src}>
            <Image
              src={src}
              alt={alt}
              width={1672}
              height={941}
              sizes="(max-width: 896px) 100vw, 896px"
              className="h-auto w-full rounded-xl"
            />
          </CarouselItem>
        ))}
      </CarouselContent>
      <div className="mt-3 flex justify-center gap-4">
        <CarouselPrevious className="static" />
        <CarouselNext className="static" />
      </div>
    </Carousel>
  );
}
