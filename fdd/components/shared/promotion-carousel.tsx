'use client';

import { useState } from 'react';
import Autoplay from 'embla-carousel-autoplay';
import {
  Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious,
} from '@/components/ui/carousel';

const offers = [
  '15% off promotion',
  'First 100 customers get 20% off',
  'Fashion Deal District grand opening',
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
        {offers.map(offer => (
          <CarouselItem key={offer}>
            <div className="district-offer">{offer}</div>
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
