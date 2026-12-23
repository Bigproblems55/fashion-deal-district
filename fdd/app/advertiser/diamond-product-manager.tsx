'use client';
import SlugProductPreview from './slug-product-preview';
import TakeDownAd from './take-down-ad';
import { useState } from 'react';
import Image from 'next/image';
import { toast } from 'sonner';
import { UploadButton } from '@/lib/uploadthing';
import { saveDiamondIntegrationSettings, submitDiamondProduct } from '@/lib/actions/diamond-product.actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';

const specs = [
  'material',
  'weight',
  'height',
  'width',
  'created',
  'modelNumber',
  'style',
  'gender',
  'ageGroup',
  'texture',
  'color',
  'condition',
] as const;
const labels: Record<(typeof specs)[number], string> = {
  material: 'Material',
  weight: 'Weight',
  height: 'Height',
  width: 'Width',
  created: 'Date created',
  modelNumber: 'Model number',
  style: 'Style',
  gender: 'Gender',
  ageGroup: 'Age group',
  texture: 'Texture',
  color: 'Color',
  condition: 'Condition',
};
type Existing = {
  id: string;
  status: string;
  denialReason: string | null;
  productName: string;
  requestedSlug: string;
  imageUrl: string;
  price: unknown;
  inventory: number;
  shippingFee: unknown;
  description: string;
  frame: string | null;
  specifications: unknown;
} | null;
type Settings = {
  fulfillmentWebhookUrl: string | null;
  paypalPayoutEmail: string | null;
  stripeConnectAccountId: string | null;
  fulfillmentWebhookSecret: string | null;
};

export default function DiamondProductManager({ existing, settings }: { existing: Existing; settings: Settings }) {
  const savedSpecs =
    existing?.specifications &&
    typeof existing.specifications === 'object' &&
    !Array.isArray(existing.specifications)
      ? (existing.specifications as Record<string, string>)
      : {};
  const [form, setForm] = useState<Record<string, string>>({
    productName: existing?.productName || '',
    requestedSlug: existing?.requestedSlug || '',
    imageUrl: existing?.status === 'withdrawn' ? '' : existing?.imageUrl || '',
    price: String(existing?.price || ''),
    inventory: existing?.status === 'withdrawn' ? '' : String(existing?.inventory || ''),
    shippingFee: String(existing?.shippingFee ?? ''),
    description: existing?.description || '',
    frame: existing?.frame || 'none',
    ...Object.fromEntries(specs.map((k) => [k, savedSpecs[labels[k]] ?? savedSpecs[k] ?? ''])),
  });
  const [integration, setIntegration] = useState({
    fulfillmentWebhookUrl: settings.fulfillmentWebhookUrl || '',
    paypalPayoutEmail: settings.paypalPayoutEmail || '',
  });
  const [busy, setBusy] = useState(false);
  const field = (key: string, value: string) => setForm((old) => ({ ...old, [key]: value }));
  async function submit() {
    setBusy(true);
    try {
      const result = await submitDiamondProduct({
        productName: form.productName,
        requestedSlug: form.requestedSlug,
        imageUrl: form.imageUrl,
        price: form.price,
        inventory: form.inventory,
        shippingFee: form.shippingFee,
        description: form.description,
        frame: form.frame as 'none' | 'frameAD1' | 'framead2',
        specifications: Object.fromEntries(specs.map((k) => [labels[k], form[k] || '']).filter(([, v]) => v)),
      });
      if (result.success) toast.success(result.message);
      else toast.error(result.message);
      if (result.success) location.reload();
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-4">
      <h2 className="text-2xl font-bold">Diamond purchasable product</h2>
      <p className="text-sm text-muted-foreground">
        Creates a testable storefront slug after admin approval. Live payouts are disabled.
      </p>
      <Card>
        <CardHeader>
          <CardTitle>Product slug submission</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {existing?.status === 'withdrawn' && (
            <p>Offline. Check inventory and upload a replacement for admin approval.</p>
          )}
          {existing?.status === 'pending' && <p className="text-amber-700">Awaiting admin approval.</p>}
          {existing?.status === 'approved' && (
            <p className="text-green-700">Approved and available for sandbox orders.</p>
          )}
          {existing?.status === 'denied' && <p className="text-destructive">Denied: {existing.denialReason}</p>}
          {existing?.status !== 'pending' && existing?.status !== 'approved' && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ['productName', 'Product name'],
                  ['requestedSlug', 'Requested slug'],
                  ['price', 'Price'],
                  ['inventory', 'Inventory quantity'],
                  ['shippingFee', 'Shipping fee'],
                ].map(([k, l]) => (
                  <label key={k} className="text-sm font-medium">
                    {l}
                    <input
                      type={['price', 'inventory', 'shippingFee'].includes(k) ? 'number' : 'text'}
                      className="mt-1 w-full rounded border bg-background p-2"
                      value={form[k] || ''}
                      onChange={(e) => field(k, e.target.value)}
                    />
                  </label>
                ))}
              </div>
              <div>
                <p className="text-sm font-medium">Product image</p>
                <UploadButton
                  endpoint="diamondProductImage"
                  onClientUploadComplete={(files) => {
                    if (files[0]) field('imageUrl', files[0].ufsUrl);
                  }}
                  onUploadError={(e) => {
                    toast.error(e.message);
                  }}
                />
              </div>
              <label className="text-sm font-medium">
                Product details
                <Textarea
                  className="mt-1"
                  value={form.description || ''}
                  onChange={(e) => field('description', e.target.value)}
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-3">
                {specs.map((k) => (
                  <label key={k} className="text-sm">
                    {labels[k]}
                    <input
                      className="mt-1 w-full rounded border bg-background p-2"
                      value={form[k] || ''}
                      onChange={(e) => field(k, e.target.value)}
                    />
                  </label>
                ))}
              </div>
              <fieldset>
                <legend className="text-sm font-medium">Frame</legend>
                <div className="mt-2 grid gap-3 sm:grid-cols-3">
                  {[
                    ['none', 'No frame', ''],
                    ['frameAD1', 'Frame 1', '/images/frameAD1.svg'],
                    ['framead2', 'Frame 2', '/images/framead2.svg'],
                  ].map(([v, l, src]) => (
                    <label
                      key={v}
                      className={`cursor-pointer rounded border p-3 text-sm ${form.frame === v ? 'border-primary ring-2 ring-primary/20' : ''}`}
                    >
                      <input type="radio" checked={form.frame === v} onChange={() => field('frame', v)} /> {l}
                      {src ? (
                        <Image
                          src={src}
                          alt={`${l} preview`}
                          width={180}
                          height={220}
                          className="mt-2 h-44 w-full object-contain"
                        />
                      ) : (
                        <div className="mt-2 flex h-44 items-center justify-center bg-muted text-muted-foreground">
                          Unframed
                        </div>
                      )}
                    </label>
                  ))}
                </div>
              </fieldset>
            </>
          )}
          <SlugProductPreview
            imageUrl={form.imageUrl}
            productName={form.productName}
            price={form.price}
            frame={form.frame}
            requestedSlug={form.requestedSlug}
          />
          {existing?.status === 'approved' && (
            <TakeDownAd kind="diamond" id={existing.id} name={existing.productName} />
          )}
          {existing?.status !== 'pending' && existing?.status !== 'approved' && (
            <Button disabled={busy || !form.imageUrl} onClick={submit}>
              {busy ? 'Submitting…' : 'Submit Diamond product for approval'}
            </Button>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Fulfillment and sandbox payout settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <label className="block text-sm">
            HTTPS fulfillment webhook
            <input
              className="mt-1 w-full rounded border bg-background p-2"
              value={integration.fulfillmentWebhookUrl}
              onChange={(e) => setIntegration({ ...integration, fulfillmentWebhookUrl: e.target.value })}
            />
          </label>
          <label className="block text-sm">
            Verified PayPal payout email
            <input
              type="email"
              className="mt-1 w-full rounded border bg-background p-2"
              value={integration.paypalPayoutEmail}
              onChange={(e) => setIntegration({ ...integration, paypalPayoutEmail: e.target.value })}
            />
          </label>
          <p className="text-xs text-muted-foreground">
            Stripe Connect:{' '}
            {settings.stripeConnectAccountId
              ? 'Sandbox account connected'
              : 'Not connected — onboarding remains disabled until Connect is configured.'}
          </p>
          {settings.fulfillmentWebhookSecret && (
            <p className="break-all text-xs">Webhook signing secret: {settings.fulfillmentWebhookSecret}</p>
          )}
          <Button
            onClick={async () => {
              const r = await saveDiamondIntegrationSettings(integration);
              if (r.success) toast.success(r.message);
              else toast.error(r.message);
            }}
          >
            Save integration settings
          </Button>
        </CardContent>
      </Card>
    </section>
  );
}
