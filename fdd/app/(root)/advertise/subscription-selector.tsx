'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PayPalButtons } from '@paypal/react-paypal-js';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  subscriptionDurations,
  subscriptionDurationLabels,
  subscriptionPrices,
  type SubscriptionDuration,
  type SubscriptionTier,
} from '@/lib/advertiser-subscriptions';
import {
  approvePayPalAdvertiserSubscription,
  createPayPalAdvertiserSubscription,
  createStripeSubscriptionCheckout,
} from '@/lib/actions/advertiser-subscription.actions';

export default function SubscriptionSelector({ tier }: { tier: SubscriptionTier }) {
  const router = useRouter();
  const [duration, setDuration] = useState<SubscriptionDuration>('30-days');
  const [provider, setProvider] = useState<'stripe' | 'paypal'>('stripe');
  const [loading, setLoading] = useState(false);
  const price = subscriptionPrices[tier][duration];

  async function checkoutWithStripe() {
    setLoading(true);
    const result = await createStripeSubscriptionCheckout(tier, duration);
    if (result.success) window.location.assign(result.url);
    else {
      toast.error(result.message);
      setLoading(false);
    }
  }

  return <div className="mt-6 border-t border-current/20 pt-5 text-foreground">
    <p className="text-sm font-semibold">Choose a subscription term</p>
    <div className="mt-3 flex flex-wrap gap-2">
      {subscriptionDurations.map((option) => <button key={option} type="button" onClick={() => setDuration(option)} className={`rounded-full border px-4 py-2 text-sm transition-colors ${duration === option ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background hover:bg-muted'}`}>{subscriptionDurationLabels[option]}</button>)}
    </div>
    <p className="mt-4 text-2xl font-bold">${price}<span className="text-sm font-normal text-muted-foreground"> / {subscriptionDurationLabels[duration]}</span></p>
    <p className="mt-4 text-sm font-semibold">Payment option</p>
    <div className="mt-2 grid grid-cols-2 gap-2">
      <button type="button" onClick={() => setProvider('stripe')} className={`rounded-full border px-4 py-2 text-sm ${provider === 'stripe' ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background'}`}>Stripe</button>
      <button type="button" onClick={() => setProvider('paypal')} className={`rounded-full border px-4 py-2 text-sm ${provider === 'paypal' ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background'}`}>PayPal</button>
    </div>
    <div className="mt-4">
      {provider === 'stripe' ? <Button className="w-full rounded-full" disabled={loading} onClick={checkoutWithStripe}>{loading ? 'Opening Stripe…' : `Subscribe with Stripe — $${price}`}</Button> : <PayPalButtons style={{ shape: 'pill', layout: 'vertical' }} forceReRender={[tier, duration, price]} createOrder={async () => {
        const result = await createPayPalAdvertiserSubscription(tier, duration);
        if (!result.success) {
          toast.error(result.message);
          throw new Error(result.message);
        }
        return result.orderId;
      }} onApprove={async ({ orderID }) => {
        const result = await approvePayPalAdvertiserSubscription(orderID);
        if (!result.success) {
          toast.error(result.message);
          return;
        }
        router.push('/advertiser/subscription/success?paypal=1');
      }} onError={(error) => {
        const message = error instanceof Error && error.message && error.message !== '[object Object]'
          ? error.message
          : 'PayPal could not load or complete the subscription. Please try again or use Stripe.';
        toast.error(message);
      }} />}
    </div>
    <p className="mt-3 text-xs text-muted-foreground">Your advertising access remains active for the selected term after payment is confirmed.</p>
  </div>;
}
