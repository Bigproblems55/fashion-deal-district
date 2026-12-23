import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import Pagination from '@/components/shared/pagination';
import ProductCard from '@/components/shared/product/product-card';
import { getViewedProductsForUser } from '@/lib/actions/product-view.actions';

export default async function ViewedProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect('/sign-in?callbackUrl=/user/viewed-products');

  const { page = '1' } = await searchParams;
  const history = await getViewedProductsForUser(session.user.id, Number(page) || 1);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="h2-bold">Frequently viewed products</h1>
        <p className="text-sm text-muted-foreground">
          {history.totalProducts} products · {history.totalViews} total views
        </p>
      </div>
      {history.hidden ? (
        <p>Your viewed-product history is hidden. You can turn it on in your profile settings.</p>
      ) : history.data.length === 0 ? (
        <p>You have not viewed any products yet.</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {history.data.map((product) => (
            <ProductCard key={product.id} product={product} viewCount={product.viewCount} />
          ))}
        </div>
      )}
      {!history.hidden && history.totalPages > 1 && (
        <Pagination page={history.page} totalPages={history.totalPages} />
      )}
    </div>
  );
}
