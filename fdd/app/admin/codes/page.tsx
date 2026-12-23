import Link from 'next/link';
import { getAllCoupons, deleteCoupon } from '@/lib/actions/coupon.actions';
import { requireAdmin } from '@/lib/auth-guard';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import DeleteDialog from '@/components/shared/delete-dialog';
import { formatDateTime } from '@/lib/utils';
import { NEW_CUSTOMER_CODE, VIP_CODE } from '@/lib/coupons';
import Pagination from '@/components/shared/pagination';

export const metadata = { title: 'Admin Coupon Codes' };

export default async function AdminCodesPage(props: { searchParams: Promise<{ page?: string }> }) {
  await requireAdmin();
  const { page: pageParam = '1' } = await props.searchParams;
  const page = Math.max(Number(pageParam) || 1, 1);
  const coupons = await getAllCoupons({ page, limit: 18 });
  const now = new Date();
  return (
    <div className="space-y-4">
      <div className="flex-between">
        <div>
          <h1 className="h2-bold">Coupon Codes</h1>
          <p className="text-sm text-muted-foreground">Create and manage percentage discounts.</p>
        </div>
        <Button nativeButton={false} render={<Link href="/admin/codes/create" />}>Create Code</Button>
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader><TableRow>
            <TableHead>CODE</TableHead><TableHead>DISCOUNT</TableHead><TableHead>AVAILABLE</TableHead><TableHead>EXPIRES</TableHead><TableHead>STATUS</TableHead><TableHead>ACTIONS</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {coupons.data.map((coupon) => (
              <TableRow key={coupon.id}>
                <TableCell className="font-mono font-semibold">{coupon.code}</TableCell>
                <TableCell>{coupon.percentOff}%</TableCell>
                <TableCell>{formatDateTime(coupon.availableAt).dateTime}</TableCell>
                <TableCell>{formatDateTime(coupon.expiresAt).dateTime}</TableCell>
                <TableCell>{coupon.availableAt > now ? 'Scheduled' : coupon.expiresAt <= now ? 'Expired' : 'Active'}</TableCell>
                <TableCell>{coupon.code === NEW_CUSTOMER_CODE || coupon.code === VIP_CODE ? <span className="text-xs text-muted-foreground">Built in</span> : <DeleteDialog id={coupon.id} action={deleteCoupon} />}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Pagination page={page} totalPages={Math.max(coupons.totalPages, 1)} />
    </div>
  );
}
