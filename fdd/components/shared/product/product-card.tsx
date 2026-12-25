import CartArtwork from './cart-artwork';
import Link from "next/link";
import { cache } from "react";
import Image from "next/image";
import {
  Card,
  CardHeader,
  CardContent,
  
} from "@/components/ui/card";   
import SalePrice from "@/components/shared/product/sale-price";
import AddToCart from "@/components/shared/product/add-to-cart"
import { getMyCart } from "@/lib/actions/cart.actions";
import Rating from "./rating";
import type { Product } from '@/types';
import { getMyProductViewCount } from '@/lib/actions/product-view.actions';
import { getMyWishlistStatus } from '@/lib/actions/wishlist.actions';
import WishlistButton from './wishlist-button';
import { getCatalogPricing, getStorefrontPrices } from '@/lib/catalog-pricing';

const getGridCart = cache(getMyCart);

const ProductCard = async({product, viewCount: suppliedViewCount} :{product: Product; viewCount?: number;}) => {
    const framePath = product.sponsoredFrame === 'frameAD1' ? '/images/frame1.webp' : product.sponsoredFrame === 'framead2' ? '/images/frame2.webp' : null;
    const showBrand = !/^cj\s*dropshipping$/i.test(product.brand.trim());
    const [useBrandPrice, [cartResult, viewCountResult, wishlistResult]] = await Promise.all([
      getCatalogPricing(),
      Promise.allSettled([
        getGridCart(),
        suppliedViewCount ?? getMyProductViewCount(product.id),
        getMyWishlistStatus(product.id),
      ]),
    ]);
    const { price, salePrice, unitPrice } = getStorefrontPrices(product, useBrandPrice);
    const cart = cartResult.status === 'fulfilled' ? cartResult.value : undefined;
    const viewCount = viewCountResult.status === 'fulfilled' ? viewCountResult.value : 0;
    const wishlist = wishlistResult.status === 'fulfilled'
      ? wishlistResult.value
      : { signedIn: false, enabled: true, isWishlisted: false };
    return ( <Card className="district-product relative w-full max-w-sm">
            {product.diamondAdvertiserId && <span className="absolute left-2 top-2 z-20 rounded bg-background/90 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Sponsored</span>}
            <WishlistButton productId={product.id} initialValue={wishlist.isWishlisted} signedIn={wishlist.signedIn}
              enabled={wishlist.enabled} className="absolute right-2 top-2 z-10 bg-background/90" />
            <CardHeader data-sale={Boolean(salePrice)} className="p-0 items-center">
                <Link data-analytics-target={product.name} href={`/product/${product.slug}`} className="relative block w-full">
                <Image
                  src={product.images[0]}
                  alt={product.name}
                  width={300}
                  height={300}
                  priority={true}
                  className={framePath ? 'w-full p-[12%] object-contain' : 'w-full object-contain'}
                />
                {framePath && <Image src={framePath} alt="" fill data-sponsored-frame="" sizes="384px" className="pointer-events-none object-fill" aria-hidden="true" />}
                </Link>
                </CardHeader>
                <CardContent className="px-1 py-2 grid gap-3">
                    {showBrand && <div className="text-xs">{product.brand}</div>}
                    <Link data-analytics-target={product.name} href={`/product/${product.slug}`}>
                    <h2 className={`text-sm ${product.diamondAdvertiserId ? 'font-bold' : 'font-medium'}`}>
                        {product.name}
                    </h2>
                    </Link>
                    <div className="flex-between gap-4">
                        <Rating value={Number(product.rating)} />
                        {product.stock > 0 ? (
                        <div className="text-right">
                            <SalePrice price={price} salePrice={salePrice} />
                            <p className="text-sm">{product.stock} in stock</p>
                          </div>
                        ): (
                            <p className="text-destructive">Out of stock (0)</p>
                        )
                    }
                    
                    </div>
                    <div>
                        {product.stock <= 0 ? null : !showBrand ? (
                            <Link href={`/product/${product.slug}`} className="block" aria-label={`Choose a style to add ${product.name} to cart`}>
                                <CartArtwork />
                            </Link>
                        ) : <AddToCart cart={cart} item={{
                            productId: product.id,
        name: product.name,
        slug: product.slug,
        price: unitPrice,
        qty: 1,
        image: product.images[0]
                        }} />}
                    </div>
                    {viewCount > 0 && (
                      <p className="text-center text-xs text-muted-foreground">
                        Viewed {viewCount} {viewCount === 1 ? 'time' : 'times'}
                      </p>
                    )}
                </CardContent>
                
                </Card>
         );
}
 
export default ProductCard;
