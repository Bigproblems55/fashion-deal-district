import { requireAdmin } from '@/lib/auth-guard';
import CouponForm from './coupon-form';

export const metadata = { title: 'Create Coupon Code' };

export default async function CreateCouponPage() {
  await requireAdmin();
  return (
    <div className="max-w-2xl space-y-6">
      <div><h1 className="h2-bold">Create Coupon Code</h1><p className="text-sm text-muted-foreground">The code is normalized to uppercase.</p></div>
      <CouponForm />
    </div>
  );
}
