import Link from 'next/link';
import { Button } from '@/components/ui/button';
import Pagination from '@/components/shared/pagination';
import ProductCard from '@/components/shared/product/product-card';
import { getViewedProductsForUser } from '@/lib/actions/product-view.actions';

export default async function AdminViewedProductsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const [{ id }, { page = '1' }] = await Promise.all([params, searchParams]);
  const history = await getViewedProductsForUser(id, Number(page) || 1, true);

  return (
    <div className="space-y-6">
      <div>
        <Button nativeButton={false} variant="link" className="px-0" render={<Link href="/admin/users" />}>
          ← Back to users
        </Button>
        <h1 className="h2-bold">Frequently viewed products</h1>
        <p className="text-sm text-muted-foreground">
          {history.userName} · {history.totalProducts} products · {history.totalViews} total views
        </p>
      </div>
      {history.data.length === 0 ? (
        <p>This user has not viewed any products yet.</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {history.data.map((product) => (
            <ProductCard key={product.id} product={product} viewCount={product.viewCount} />
          ))}
        </div>
      )}
      {history.totalPages > 1 && <Pagination page={history.page} totalPages={history.totalPages} />}
    </div>
  );
}
