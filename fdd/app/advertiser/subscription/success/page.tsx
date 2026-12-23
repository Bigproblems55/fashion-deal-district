import PaymentStatus from '../../payment-status';
import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import { activateStripeAdvertiserSubscription } from '@/lib/actions/advertiser-subscription.actions';
import { Button } from '@/components/ui/button';

export default async function AdvertiserSubscriptionSuccessPage({ searchParams }: { searchParams: Promise<{ session_id?: string; paypal?: string }> }) {
  const { session_id: checkoutId, paypal } = await searchParams;
  let message = 'Your PayPal payment was confirmed and your advertising subscription is active.';
  if (checkoutId) {
    const subscription = await activateStripeAdvertiserSubscription(checkoutId);
    if (subscription.status !== 'active') return <PaymentStatus failed={subscription.status === 'failed'} />;
    message = 'Your Stripe payment was confirmed and your advertising subscription is active.';
  } else if (!paypal) {
    message = 'Your advertising subscription is active.';
  }

  return <div className="mx-auto max-w-xl rounded-xl border bg-card p-8 text-center shadow-sm">
    <CheckCircle2 className="mx-auto size-14 text-green-600" />
    <h1 className="mt-4 text-3xl font-bold">Subscription activated</h1>
    <p className="mt-3 text-muted-foreground">{message}</p>
    <Button className="mt-6" nativeButton={false} render={<Link href="/advertiser" />}>Go to advertiser dashboard</Button>
  </div>;
}
