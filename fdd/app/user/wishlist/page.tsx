import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import ProductCard from '@/components/shared/product/product-card';
import { getMyWishlist } from '@/lib/actions/wishlist.actions';

export default async function WishlistPage() {
  const session = await auth();
  if (!session?.user?.id) redirect('/sign-in?callbackUrl=/user/wishlist');
  const wishlist = await getMyWishlist();

  return (
    <div className="space-y-6">
      <h1 className="h2-bold">My wishlist</h1>
      {!wishlist.enabled ? (
        <p>Your favorites list is hidden. Turn it on in your profile settings to view it.</p>
      ) : wishlist.products.length === 0 ? (
        <p>Your wishlist is empty.</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {wishlist.products.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      )}
    </div>
  );
}
