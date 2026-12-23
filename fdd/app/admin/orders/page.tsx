import { shipmentState } from '@/lib/shipment';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { deleteOrder, deleteOrdersOnPage, getAllOrders } from '@/lib/actions/order.actions';
import { formatCurrency, formatDateTime, formatId } from '@/lib/utils';
import { Metadata } from 'next';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import Pagination from '@/components/shared/pagination';
import DeleteDialog from '@/components/shared/delete-dialog';
import { requireAdmin } from '@/lib/auth-guard';

export const metadata: Metadata = {
  title: 'Admin Orders',
};

const AdminOrdersPage = async (props: {
  searchParams: Promise<{ page: string; query: string }>;
}) => {
  const { page: pageParam = '1', query: searchText } = await props.searchParams;
  const requestedPage = Number(pageParam);
  const page = Number.isSafeInteger(requestedPage) ? Math.max(requestedPage, 1) : 1;

  await requireAdmin();

  const orders = await getAllOrders({
    page,
    query: searchText,
  });
  const orderIds = orders.data.map(({ id }) => id);

  return (
    <div className='space-y-2'>
      <div className='flex items-center gap-3'>
        <h1 className='h2-bold'>Orders</h1>
        {searchText && (
          <div>
            Filtered by <i>&quot;{searchText}&quot;</i>{' '}
            <Link href='/admin/orders'>
              <Button variant='outline' size='sm'>
                Remove Filter
              </Button>
            </Link>
          </div>
        )}
        {orderIds.length > 0 && (
          <DeleteDialog
            key={orderIds.join(',')}
            id={orderIds}
            action={deleteOrdersOnPage}
            label="Delete page"
            description={`Permanently delete all ${orders.data.length} ${orders.data.length === 1 ? 'order shown' : 'orders shown'} on this page? This cannot be undone.`}
          />
        )}
      </div>
      <div className='overflow-x-auto'>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ID</TableHead>
              <TableHead>DATE</TableHead>
              <TableHead>BUYER</TableHead>
              <TableHead>TOTAL</TableHead>
              <TableHead>PAID</TableHead>
              <TableHead>FULFILLMENT</TableHead>
              <TableHead>FEEDBACK</TableHead>
              <TableHead>ACTIONS</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders.data.map((order) => (
              <TableRow key={order.id}>
                <TableCell>{formatId(order.id)}</TableCell>
                <TableCell>
                  {formatDateTime(order.createdAt).dateTime}
                </TableCell>
                <TableCell>{order.user?.name || order.guestEmail || 'Anonymous guest'}</TableCell>
                <TableCell>{formatCurrency(order.totalPrice)}</TableCell>
                <TableCell>
                  {order.isPaid || order.deliveredAt
                    ? 'Paid'
                    : 'Not Paid'}
                </TableCell>
                <TableCell>
                  {order.isDelivered && order.deliveredAt
                    ? formatDateTime(order.deliveredAt).dateTime
                    : shipmentState(order).status}
                </TableCell>
                <TableCell>
                  {order.feedback ? (
                    <Button nativeButton={false} variant="link" size="sm" render={<Link href={`/admin/orders/${order.id}/feedback`} />}>
                      Yes
                    </Button>
                  ) : 'No'}
                </TableCell>
                <TableCell>
                  <Button  variant='outline' size='sm'>
                    <Link href={`/order/${order.id}`}>Details</Link>
                  </Button>
                  <DeleteDialog id={order.id} action={deleteOrder} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Pagination
          page={orders.currentPage}
          totalPages={orders.totalPages}
        />
      </div>
    </div>
  );
};

export default AdminOrdersPage;
