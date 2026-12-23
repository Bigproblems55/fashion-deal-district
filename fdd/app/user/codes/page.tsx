import AccountCard from '../account-card';
import { getMyAvailableCoupons } from '@/lib/actions/coupon.actions';
import { formatDateTime } from '@/lib/utils';

export const metadata = { title: 'My Coupon Codes' };

export default async function MyCodesPage() {
  const coupons = await getMyAvailableCoupons();
  return (
    <AccountCard>
      <div><h1 className="h2-bold">Available Codes</h1><p className="text-sm text-muted-foreground">Enter one of these codes during checkout.</p></div>
      {coupons.length === 0 ? <p className="rounded-none bg-muted p-5 text-sm">You do not have any active coupon codes right now.</p> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {coupons.map((coupon) => (
            <div key={coupon.id} className="border p-5">
              <p className="font-mono text-lg font-bold">{coupon.code}</p>
              <p className="mt-2 text-2xl font-semibold">{coupon.percentOff}% off</p>
              <p className="mt-3 text-xs text-muted-foreground">Expires {formatDateTime(coupon.expiresAt).dateTime}</p>
            </div>
          ))}
        </div>
      )}
    </AccountCard>
  );
}
