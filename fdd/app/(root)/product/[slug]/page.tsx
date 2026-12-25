import { wooProducts } from '@/lib/supplier-checkout';
import { eproloVariants } from '@/lib/eprolo-shipping';
import { getSupplierGallery } from '@/lib/cj-shipping';
import { cache, Suspense } from 'react';
import { productMetadata, productJson } from '@/lib/seo';
import RecommendationCarousel from "@/components/shared/product/recommendation-carousel";
import { getProductBySlug, getRecommendedProducts } from "@/lib/actions/product.actions";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card"
import SalePrice from "@/components/shared/product/sale-price";
import ProductImages from "@/components/shared/product/product-images";
import AddToCart from "@/components/shared/product/add-to-cart";
import { getMyCart } from "@/lib/actions/cart.actions";
import Image from "next/image";
import ReviewList from "./review-list";
import ShippingWidget from "./shipping-widget";
import {auth} from "@/auth";
import Rating from "@/components/shared/product/rating";
import { canReviewProduct } from "@/lib/actions/review.actions";
import { getMyProductViewCount } from "@/lib/actions/product-view.actions";
import ProductViewCount from "./product-view-count";
import { getMyWishlistForProducts, getMyWishlistStatus } from "@/lib/actions/wishlist.actions";
import WishlistButton from "@/components/shared/product/wishlist-button";
import { ProductVariantProvider } from "@/components/shared/product/product-variant-context";
import { getCatalogPricing, getStorefrontPrices } from "@/lib/catalog-pricing";

const loadProduct = cache(getProductBySlug);

export async function generateMetadata({ params }: { params: Promise<{slug: string}> }) {
    const product = await loadProduct((await params).slug);
    if (!product) notFound();
    return productMetadata(product);
}

const loadRecommendations = cache(async (productId: string, useBrandPrice: boolean) => {
    const recommendations = await getRecommendedProducts(21).catch(() => []);
    const products = recommendations
        .filter(item => item.id !== productId)
        .slice(0, 20)
        .map(({ id, name, slug, brand, category, images, stock, ...prices }) => ({
            id, name, slug, brand, category, images, stock,
            ...getStorefrontPrices(prices, useBrandPrice),
        }));
    if (!products.length) return { products, wishlist: null };

    const wishlist = await getMyWishlistForProducts(products.map(item => item.id))
        .catch(() => null);
    return { products, wishlist };
});

async function ProductRecommendations({ productId, useBrandPrice, vertical = false }: {
    productId: string;
    useBrandPrice: boolean;
    vertical?: boolean;
}) {
    const { products, wishlist } = await loadRecommendations(productId, useBrandPrice);
    const split = Math.min(8, Math.ceil(products.length / 2));
    if (vertical) {
        return (
            <RecommendationCarousel
                vertical
                products={products.slice(0, split)}
                wishlist={wishlist}
                headingId="sidebar-recommendations"
                title="More to explore"
                className="mt-5"
            />
        );
    }
    return (
        <RecommendationCarousel
            products={products.slice(split)}
            wishlist={wishlist}
            title="You may also like"
            description="Explore more watches, jewelry and accessories from our collection."
        />
    );
}

const ProductDetailsPage = async (props: {
    params: Promise<{slug:string}>
}) => {
    const {slug} = await props.params;
    const [product, useBrandPrice] = await Promise.all([loadProduct(slug), getCatalogPricing()]);
    if(!product){
        notFound();
    }
    const { price, salePrice, unitPrice } = getStorefrontPrices(product, useBrandPrice);
    const session = await auth();
    const userId = session?.user?.id;
    const [viewCountResult, cartResult, canReviewResult, wishlistResult] = await Promise.allSettled([
        userId ? getMyProductViewCount(product.id) : Promise.resolve(0),
        getMyCart(),
        userId ? canReviewProduct(product.id) : Promise.resolve(false),
        getMyWishlistStatus(product.id),
    ]);
    const productViewCount = viewCountResult.status === 'fulfilled' ? viewCountResult.value : 0;
    const cart = cartResult.status === 'fulfilled' ? cartResult.value : undefined;
    const canReview = canReviewResult.status === 'fulfilled' ? canReviewResult.value : false;
    const wishlist = wishlistResult.status === 'fulfilled'
        ? wishlistResult.value
        : { signedIn: Boolean(userId), enabled: true, isWishlisted: false };
    const showBrand = !/^cj\s*dropshipping$/i.test(product.brand.trim());
    const importedSpecifications = product.specifications &&
        typeof product.specifications === 'object' &&
        !Array.isArray(product.specifications)
        ? Object.entries(product.specifications).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && Boolean(entry[1]))
        : [];
    const [woo] = await wooProducts([product.id]);
    const supplier = !product.eprolo && !woo && !showBrand && product.supplierSku
        ? await getSupplierGallery(product.supplierSku, product.images[0]).catch(() => null)
        : undefined;
    const epOptions = product.eprolo ? eproloVariants(product.variants).filter(v => v.inventory_quantity > 0).map(v => v.title) : [];
    const styles = product.eprolo ? [{ image:product.images[0], name:'', options:epOptions }] : supplier?.styles.length ? supplier.styles : product.images.map(image => ({
        image, name: '', options: [],
    }));
    const gallery = [...new Set([...product.images, ...(supplier?.images ?? []), ...product.specImages])];
    return <>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: productJson(product, price, salePrice) }} />
        {product.pageFeaturedBanner && (
            <section
                className="mx-auto mb-10 overflow-hidden rounded-sm"
                style={{ maxWidth: `${product.pageFeaturedBannerWidth}px` }}
            >
                <Image
                    src={product.pageFeaturedBanner}
                    alt={`${product.name} featured banner`}
                    className="h-auto w-full object-cover object-center"
                    width={product.pageFeaturedBannerWidth}
                    height={product.pageFeaturedBannerHeight}
                    priority
                    unoptimized
                />
            </section>
        )}
        <section>
            <ProductVariantProvider key={product.id} preselect={product.eprolo && !!epOptions.length} mainImage={product.images[0]} styles={styles} unavailable={supplier === null || (product.eprolo && !epOptions.length)}>
            <div className="grid grid-cols-1 md:grid-cols-5">
                {/*Images Column*/}
                <div className="min-w-0 md:col-span-2">
                    <ProductImages images={gallery} frame={product.sponsoredFrame} />
                </div>
                <div className="min-w-0 space-y-5 py-5 md:col-span-2 md:px-5 md:py-0">
                    <Card className="gap-3 rounded-xl border p-4 wrap-anywhere">
                        <p className="text-muted-foreground">
                            {showBrand && `${product.brand} · `}{product.category}
                        </p>
                        <h1 className="h3-bold">{product.name}</h1>
                        <div className="flex flex-wrap items-center gap-2">
                            <Rating value={Number(product.rating)} />
                            <p>{product.numReviews} Reviews</p>
                        </div>
                        <div className="text-right">
                            <SalePrice price={price} salePrice={salePrice} />
                            <p className="text-sm">{product.stock} in stock</p>
                          </div>
                    </Card>
                    {product.description && <Card className="gap-0 rounded-xl border py-0">
                        <h2 className="bg-muted/50 px-3 py-4 text-base font-semibold">Description</h2>
                        <p className="border-t p-3 text-base leading-relaxed whitespace-pre-line wrap-anywhere">{product.description}</p>
                    </Card>}
                    <Card className="gap-0 rounded-xl border py-0">
                        <h2 className="bg-muted/50 px-3 py-4 text-base font-semibold">Specifications</h2>
                        <dl className="divide-y border-t wrap-anywhere">
                            <div className="grid grid-cols-2 gap-4 p-3">
                                <dt className="text-muted-foreground">Category</dt>
                                <dd>{product.category}</dd>
                            </div>
                            {importedSpecifications.map(([label, value]) => (
                                <div key={label} className="grid grid-cols-2 gap-4 p-3">
                                    <dt className="text-muted-foreground">{label}</dt>
                                    <dd>{value}</dd>
                                </div>
                            ))}
                            {product.color !== 'Unspecified' && (
                                <div className="grid grid-cols-2 gap-4 p-3">
                                    <dt className="text-muted-foreground">Color</dt>
                                    <dd>{product.color}</dd>
                                </div>
                            )}
                            {product.style !== 'Unspecified' && (
                                <div className="grid grid-cols-2 gap-4 p-3">
                                    <dt className="text-muted-foreground">Style</dt>
                                    <dd>{product.style}</dd>
                                </div>
                            )}
                            {product.gender !== 'Unisex' && product.gender !== 'Unspecified' && (
                                <div className="grid grid-cols-2 gap-4 p-3">
                                    <dt className="text-muted-foreground">Gender</dt>
                                    <dd>{product.gender}</dd>
                                </div>
                            )}
                        </dl>
                    </Card>
                </div>
                {/* Action Column */}
                <div className="min-w-0">
                    <Card className="relative has-[>button]:pt-14">
                        <WishlistButton productId={product.id} initialValue={wishlist.isWishlisted} signedIn={wishlist.signedIn}
                            enabled={wishlist.enabled} className="absolute right-2 top-1" />
                        <CardContent>
                            <div className="mb-2 flex justify-between">
                                <div>Price</div>
                                <div>
                                    <SalePrice price={price} salePrice={salePrice} />
                                </div>
                            </div>
                            {userId && <ProductViewCount key={product.id} productId={product.id} initialCount={productViewCount} />}
                            <div className="mb-2 flex justify-between">
                                <div>Status</div>
                                {product.stock > 0 ?(
                                    <Badge variant='outline'>{product.stock} in stock</Badge>
                                ):(
                                    <Badge variant="destructive">Out of stock (0)</Badge>
                                )}
                            </div>
                            {product.stock > 0 && (
                                <div className="flex-center">
                                    <AddToCart 
                                    cart={cart}
                                    item={{
                                        productId:product.id,
                                        name: product.name,
                                        slug: product.slug,
                                        price: unitPrice,
                                        qty:1,
                                        image:product.images![0]
                                    }} />
                                </div>
                            )}
                        </CardContent>
                    </Card>
                    <Suspense fallback={null}>
                        <ProductRecommendations vertical productId={product.id} useBrandPrice={useBrandPrice} />
                    </Suspense>
                </div>
            </div>
        {session?.user?.role === 'admin' && userId && !product.eprolo && (
            <ShippingWidget cart={cart} key={product.id} productId={product.id} connected={Boolean(woo || product.supplierSku)} />
        )}
            </ProductVariantProvider>
        </section>
        <section className="mt-10">
            <h2 className="h2-bold">Customer Reviews</h2>
            <ReviewList
                userId={userId || ''}
                productId={product.id}
                productSlug={product.slug}
                canReview={canReview}
            />
        </section>
        <Suspense fallback={null}>
            <ProductRecommendations productId={product.id} useBrandPrice={useBrandPrice} />
        </Suspense>
    </>;
}
 
export default ProductDetailsPage;
