'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PayPalButtons } from '@paypal/react-paypal-js';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { productAddonUnitPrices, type SubscriptionTier } from '@/lib/advertiser-subscriptions';
import { approvePayPalProductAddonOrder, createPayPalProductAddonOrder, createStripeProductAddonCheckout } from '@/lib/actions/advertiser-product-addon.actions';

type Quantities = { slug: number; clickThrough: number };
type Balance = { tier: SubscriptionTier; slug: number; clickThrough: number };

export default function ProductAddonManager({ tiers, balances }: { tiers: SubscriptionTier[]; balances: Balance[] }) {
  const router = useRouter();
  const [quantities, setQuantities] = useState<Record<string, Quantities>>({});
  const [providers, setProviders] = useState<Record<string, 'stripe' | 'paypal'>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const quantityFor = (tier: SubscriptionTier) => quantities[tier] ?? { slug: 0, clickThrough: 0 };
  const providerFor = (tier: SubscriptionTier) => providers[tier] ?? 'stripe';

  function update(tier: SubscriptionTier, key: keyof Quantities, value: number) {
    setQuantities((current) => ({ ...current, [tier]: { ...quantityFor(tier), [key]: Math.max(0, Math.floor(value || 0)) } }));
  }

  async function stripeCheckout(tier: SubscriptionTier) {
    const quantity = quantityFor(tier);
    setBusy(tier);
    const result = await createStripeProductAddonCheckout(tier, quantity.slug, quantity.clickThrough);
    if (result.success) window.location.assign(result.url);
    else {
      toast.error(result.message);
      setBusy(null);
    }
  }

  return <section className="space-y-4">
    <div>
      <h2 className="text-2xl font-bold">Product add-ons</h2>
      <p className="text-sm text-muted-foreground">Buy additional product slots as storefront slug pages, external click-through listings, or a mix of both. Add-ons require admin approval before placement.</p>
    </div>
    <div className="grid gap-4 xl:grid-cols-2">
      {tiers.map((tier) => {
        const quantity = quantityFor(tier);
        const totalQuantity = quantity.slug + quantity.clickThrough;
        const unitPrice = productAddonUnitPrices[tier];
        const total = totalQuantity * unitPrice;
        const balance = balances.find((item) => item.tier === tier);
        const provider = providerFor(tier);
        return <Card key={tier}>
          <CardHeader>
            <CardTitle>{tier} product add-ons</CardTitle>
            <p className="text-sm text-muted-foreground">${unitPrice} per product · slug or URL click-through</p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-md bg-muted p-3 text-sm"><span className="font-medium">Available paid slots:</span> {balance?.slug ?? 0} slug · {balance?.clickThrough ?? 0} click-through</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium">Product slug pages<input type="number" min={0} max={100} value={quantity.slug} onChange={(event) => update(tier, 'slug', Number(event.target.value))} className="mt-1 block w-full rounded border bg-background px-3 py-2" /></label>
              <label className="text-sm font-medium">URL click-through products<input type="number" min={0} max={100} value={quantity.clickThrough} onChange={(event) => update(tier, 'clickThrough', Number(event.target.value))} className="mt-1 block w-full rounded border bg-background px-3 py-2" /></label>
            </div>
            <div className="flex items-end justify-between rounded-md border p-3"><div><p className="text-sm text-muted-foreground">{totalQuantity} × ${unitPrice}</p><p className="text-xs text-muted-foreground">{quantity.slug} slug + {quantity.clickThrough} click-through</p></div><p className="text-2xl font-bold">${total}</p></div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setProviders((old) => ({ ...old, [tier]: 'stripe' }))} className={`rounded-full border px-4 py-2 text-sm ${provider === 'stripe' ? 'border-primary bg-primary text-primary-foreground' : 'bg-background'}`}>Stripe</button>
              <button type="button" onClick={() => setProviders((old) => ({ ...old, [tier]: 'paypal' }))} className={`rounded-full border px-4 py-2 text-sm ${provider === 'paypal' ? 'border-primary bg-primary text-primary-foreground' : 'bg-background'}`}>PayPal</button>
            </div>
            {provider === 'stripe' ? <Button className="w-full" disabled={totalQuantity < 1 || totalQuantity > 100 || busy === tier} onClick={() => stripeCheckout(tier)}>{busy === tier ? 'Opening Stripe…' : `Purchase ${totalQuantity || ''} add-on${totalQuantity === 1 ? '' : 's'} — $${total}`}</Button> : totalQuantity > 0 && totalQuantity <= 100 ? <PayPalButtons style={{ shape: 'pill', layout: 'vertical' }} forceReRender={[tier, quantity.slug, quantity.clickThrough, total]} createOrder={async () => {
              const result = await createPayPalProductAddonOrder(tier, quantity.slug, quantity.clickThrough);
              if (!result.success) { toast.error(result.message); throw new Error(result.message); }
              return result.orderId;
            }} onApprove={async ({ orderID }) => {
              const result = await approvePayPalProductAddonOrder(orderID);
              if (!result.success) {
                toast.error(result.message);
                return;
              }
              toast.success('Product add-on credits purchased');
              router.refresh();
            }} onError={() => toast.error('PayPal could not complete the product add-on purchase.')} /> : <Button className="w-full" disabled>Choose at least one product</Button>}
            <p className="text-xs text-muted-foreground">Payments use your configured Stripe or PayPal test environment until live credentials are enabled.</p>
          </CardContent>
        </Card>;
      })}
    </div>
  </section>;
}
