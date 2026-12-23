import PaymentStatus from '../../payment-status';
import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import { activateStripeProductAddonPurchase } from '@/lib/actions/advertiser-product-addon.actions';
import { Button } from '@/components/ui/button';

export default async function ProductAddonSuccessPage({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  const { session_id: checkoutId } = await searchParams;
  if (!checkoutId) throw new Error('Stripe checkout session is missing');
  const purchase = await activateStripeProductAddonPurchase(checkoutId);
  if (purchase.status !== 'paid') return <PaymentStatus failed={purchase.status === 'failed'} />;
  return <div className="mx-auto max-w-xl rounded-xl border bg-card p-8 text-center shadow-sm">
    <CheckCircle2 className="mx-auto size-14 text-green-600" />
    <h1 className="mt-4 text-3xl font-bold">Product add-ons activated</h1>
    <p className="mt-3 text-muted-foreground">You now have {purchase.slugQuantity} slug and {purchase.clickThroughQuantity} click-through product slot{purchase.slugQuantity + purchase.clickThroughQuantity === 1 ? '' : 's'} available.</p>
    <Button className="mt-6" nativeButton={false} render={<Link href="/advertiser" />}>Return to advertiser dashboard</Button>
  </div>;
}
