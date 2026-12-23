'use client'
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/components/ui/carousel';
import { Product } from '@/types';
import Autoplay from 'embla-carousel-autoplay'
import Link from 'next/link';
import Image from 'next/image';
import { useMemo, useState } from 'react';

type CarouselProduct = Pick<
    Product,
    'id' | 'name' | 'slug' | 'bannerWidth' | 'bannerHeight'
> & { banner: string };

const defaultAds: CarouselProduct[] = [
    {
        id: 'grand-opening-ad',
        name: 'Six Month Grand Opening Event',
        slug: '',
        banner: '/images/banner-1.jpg',
        bannerWidth: 2172,
        bannerHeight: 724,
    },
    {
        id: 'new-customer-ad',
        name: 'New Customers Get 15% Off',
        slug: '',
        banner: '/images/Home-Banner.jpg',
        bannerWidth: 2137,
        bannerHeight: 736,
    },
    {
        id: 'vip-ad',
        name: 'VIP Promotion',
        slug: '',
        banner: '/images/vip-ad.jpg',
        bannerWidth: 2137,
        bannerHeight: 736,
    },
];

const ProductCarousel = ({data}:{data:CarouselProduct[]}) =>{
    const [autoplay] = useState(() =>
        Autoplay({
            delay: 4000,
            stopOnInteraction: true,
            stopOnMouseEnter: true,
        })
    );
    const plugins = useMemo(() => [autoplay], [autoplay]);
    const slides = data.length > 0 ? data : defaultAds;

    return <Carousel className="w-full" opts={{loop:true}}
    plugins={plugins}
    >
        <CarouselContent>
            {slides.map((product) =>(
                <CarouselItem key={product.id}>
                    <Link data-analytics-target={product.name} href={product.slug ? `/product/${product.slug}` : '/'}>
                    <div className="relative mx-auto aspect-[3/1]">
                        <Image 
                            src={product.banner}
                            alt={product.name}
                            height={product.bannerHeight}
                            width={product.bannerWidth}
                            sizes='100vw'
                            unoptimized
                            className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 flex items-end justify-center">
                            <h2 className="bg-gray-900 bg-opacity-50 text-2xl font-bold px-2 text-white">
                                {product.name}
                            </h2>
                        </div>
                    </div>
                    </Link>
                </CarouselItem>
            ))}
        </CarouselContent>
        <CarouselPrevious />
        <CarouselNext />
    </Carousel>
}

export default ProductCarousel;
