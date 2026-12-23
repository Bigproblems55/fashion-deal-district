import Link from 'next/link';
import Image from 'next/image';
import { getAllProducts, deleteProduct } from '@/lib/actions/order.actions';
import { formatCurrency, formatId } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import Pagination from '@/components/shared/pagination';
import DeleteDialog from '@/components/shared/delete-dialog';
import { requireAdmin } from '@/lib/auth-guard';
import ProductSaleControl from '@/components/admin/product-sale-control';
import ProductPriceControl from '@/components/admin/product-price-control';
import StickyTableScroll from '@/components/admin/sticky-table-scroll';
import { getCatalogPricing } from '@/lib/catalog-pricing';
import { setCatalogPriceSource } from '@/lib/actions/catalog-pricing.actions';

const AdminProductsPage = async (props: {
  searchParams: Promise<{
    page: string;
    query: string;
    category: string;
  }>;
}) => {
  await requireAdmin();

  const searchParams = await props.searchParams;

  const page = Number(searchParams.page) || 1;
  const searchText = searchParams.query || '';
  const category = searchParams.category || '';

  const [products, useBrandPrice] = await Promise.all([
    getAllProducts({ query: searchText, page, category, limit: 18 }),
    getCatalogPricing(),
  ]);

  return (
    <div className='space-y-2'>
      <div className='flex-between'>
        <div className='flex items-center gap-3'>
          <h1 className='h2-bold'>Products</h1>
          {searchText && (
            <div>
              Filtered by <i>&quot;{searchText}&quot;</i>{' '}
              <Link href='/admin/products'>
                <Button variant='outline' size='sm'>
                  Remove Filter
                </Button>
              </Link>
            </div>
          )}
        </div>
        <Button
          nativeButton={false}
          variant='default'
          render={<Link href='/admin/products/create' />}
        >
          Create Product
        </Button>
      </div>

      <p className="text-sm text-muted-foreground">
        <strong className="text-foreground">The storefront uses {useBrandPrice ? 'Brand Price' : 'Price'}.</strong>{' '}
        Click a price column heading to switch the entire catalog, including products outside this view.
        Active sales take priority. Blank Brand Prices fall back to Price.
      </p>
      <StickyTableScroll>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>ID</TableHead>
            <TableHead>PICTURE</TableHead>
            <TableHead>NAME</TableHead>
            <TableHead>SUPPLIER SKU</TableHead>
            <TableHead>CJ ID</TableHead>
            <TableHead className='text-right'>ORIGINAL PRICE</TableHead>
            <TableHead className='text-right'>
              <form action={setCatalogPriceSource.bind(null, 'price')}>
                <Button type="submit" size="sm" aria-pressed={!useBrandPrice} variant={useBrandPrice ? 'ghost' : 'default'}>
                  {!useBrandPrice && <span aria-hidden="true">✓</span>} Price
                </Button>
              </form>
            </TableHead>
            <TableHead className='text-right'>
              <form action={setCatalogPriceSource.bind(null, 'brandPrice')}>
                <Button type="submit" size="sm" aria-pressed={useBrandPrice} variant={useBrandPrice ? 'default' : 'ghost'}>
                  {useBrandPrice && <span aria-hidden="true">✓</span>} Brand Price
                </Button>
              </form>
            </TableHead>
            <TableHead className='text-right'>SALE</TableHead>
            <TableHead>CATEGORY</TableHead>
            <TableHead>STOCK</TableHead>
            <TableHead>RATING</TableHead>
            <TableHead className='w-[100px]'>ACTIONS</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {products.data.map((product) => (
            <TableRow key={product.id}>
              <TableCell>{formatId(product.id)}</TableCell>
              <TableCell>
                <Image
                  src={product.images[0] || '/images/screen.png'}
                  alt={`${product.name} thumbnail`}
                  width={56}
                  height={56}
                  className='h-14 w-14 rounded-sm border bg-white object-contain'
                />
              </TableCell>
              <TableCell>
                <Link
                  href={product.adHidden ? `/admin/products/${product.id}` : `/product/${product.slug}`}
                  className='font-medium text-primary underline-offset-4 hover:underline'
                  title={product.adHidden ? 'View unpublished product in Admin' : `View ${product.name} on the storefront`}
                >
                  {product.name}
                </Link>
                {product.adHidden && <span className="ml-2 text-xs text-muted-foreground">Unpublished</span>}
              </TableCell>
              <TableCell className='font-mono text-xs'>{product.supplierSku || '—'}</TableCell>
              <TableCell className='font-mono text-xs'>{product.cjId || '—'}</TableCell>
              <TableCell className='text-right font-medium'>{formatCurrency(product.originalPrice.toString())}</TableCell>
              <TableCell className='text-right'>
                <div className="flex justify-end">
                  <ProductPriceControl productId={product.id} price={product.price} />
                </div>
              </TableCell>
              <TableCell className='text-right'>
                <div className="flex justify-end">
                  <ProductPriceControl productId={product.id} price={product.brandPrice} brand />
                </div>
              </TableCell>
              <TableCell className='text-right'>
                <div className="flex justify-end">
                  <ProductSaleControl productId={product.id} price={product.price} salePrice={product.salePrice} />
                </div>
              </TableCell>
              <TableCell>{product.category}</TableCell>
              <TableCell>{product.stock}</TableCell>
              <TableCell>{product.rating}</TableCell>
              <TableCell className='flex items-start gap-1'>
                <Button
                  nativeButton={false}
                  variant='outline'
                  size='sm'
                  render={<Link href={`/admin/products/${product.id}`} />}
                >
                  Edit
                </Button>
                <DeleteDialog id={product.id} action={deleteProduct} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      </StickyTableScroll>
      <Pagination page={page} totalPages={Math.max(products.totalPages, 1)} />
    </div>
  );
};

export default AdminProductsPage;
