'use client';
import SlugProductPreview from './slug-product-preview';
import TakeDownAd from './take-down-ad';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import { toast } from 'sonner';
import { UploadButton } from '@/lib/uploadthing';
import { submitProductAddon } from '@/lib/actions/advertiser-product-addon-submission.actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { SubscriptionTier } from '@/lib/advertiser-subscriptions';

type Balance = { tier: SubscriptionTier; slug: number; clickThrough: number };
type Submission = {
  imageUrl: string;
  price: string | null;
  frame: string | null;
  id: string;
  productId: string | null;
  tier: string;
  type: string;
  productName: string;
  status: string;
  denialReason: string | null;
  requestedSlug: string | null;
  targetUrl: string | null;
};
const specificationFields = [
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

export default function ProductAddonSubmissionManager({
  balances,
  submissions,
}: {
  balances: Balance[];
  submissions: Submission[];
}) {
  const available = balances.flatMap((balance) => [
    ...(balance.slug > 0 ? [{ tier: balance.tier, type: 'slug' as const }] : []),
    ...(balance.clickThrough > 0 ? [{ tier: balance.tier, type: 'clickThrough' as const }] : []),
  ]);
  const slots = [
    ...submissions
      .filter(
        (item) =>
          item.productId &&
          ['withdrawn', 'denied'].includes(item.status) &&
          balances.some((b) => b.tier === item.tier),
      )
      .map((item) => ({
        tier: item.tier as SubscriptionTier,
        type: 'slug' as const,
        id: item.id,
        name: item.productName,
      })),
    ...available.map((option) => ({ ...option, id: '', name: '' })),
  ];
  const first = slots[0];
  const [selection, setSelection] = useState(first ? `${first.tier}:${first.type}:${first.id}` : '');
  const [imageUrl, setImageUrl] = useState('');
  const [frame, setFrame] = useState<'none' | 'frameAD1' | 'framead2'>('none');
  const [form, setForm] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [tier, type, replacementId] = selection.split(':') as [SubscriptionTier, 'slug' | 'clickThrough', string];
  const set = (key: string, value: string) => setForm((old) => ({ ...old, [key]: value }));
  const specifications = useMemo(
    () =>
      Object.fromEntries(specificationFields.map((key) => [key, form[key] || '']).filter(([, value]) => value)),
    [form],
  );

  async function submit() {
    if (!selection) return toast.error('Purchase or select an available product slot first');
    setBusy(true);
    const common = {
      tier,
      type,
      replacementId: replacementId || undefined,
      productName: form.productName || '',
      imageUrl,
      frame,
    };
    const result =
      type === 'slug'
        ? await submitProductAddon({
            ...common,
            type: 'slug',
            requestedSlug: form.requestedSlug || '',
            price: form.price || '',
            inventory: form.inventory || '',
            shippingFee: form.shippingFee || '',
            description: form.description || '',
            specifications,
          })
        : await submitProductAddon({ ...common, type: 'clickThrough', targetUrl: form.targetUrl || '' });
    setBusy(false);
    if (!result.success) return toast.error(result.message);
    toast.success(result.message);
    window.location.reload();
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold">Submit purchased product add-ons</h2>
        <p className="text-sm text-muted-foreground">
          Taking down a click-through ad returns its slot. To replace a product page, select its reserved slot
          below. All replacements require admin approval.
        </p>
      </div>
      {submissions.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2">
          {submissions.map((item) => (
            <div key={item.id} className="rounded-md border p-3 text-sm">
              <p className="font-medium">{item.productName}</p>
              <p>
                {item.tier} · {item.type === 'slug' ? `/product/${item.requestedSlug}` : item.targetUrl}
              </p>
              <p
                className={
                  item.status === 'approved'
                    ? 'text-green-700'
                    : item.status === 'denied'
                      ? 'text-destructive'
                      : 'text-amber-700'
                }
              >
                {item.status === 'withdrawn' ? 'Offline' : item.status}
              </p>
              {item.type === 'slug' && <SlugProductPreview {...item} />}
              {item.status === 'approved' && <TakeDownAd kind="addon" id={item.id} name={item.productName} />}
              {item.denialReason && <p className="mt-1 text-destructive">{item.denialReason}</p>}
            </div>
          ))}
        </div>
      )}
      {slots.length === 0 ? (
        <p className="rounded-md border border-dashed p-5 text-sm text-muted-foreground">
          You do not currently have an unused product add-on slot. Purchased slots appear here after payment
          confirmation.
        </p>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>{replacementId ? 'Replacement product submission' : 'New product submission'}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm font-medium">Choose the purchased product slot to fill out</p>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                {slots.map((option) => {
                  const value = `${option.tier}:${option.type}:${option.id}`;
                  const selected = selection === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => {
                        setSelection(value);
                        setImageUrl('');
                        setForm({});
                        setFrame('none');
                      }}
                      className={`rounded-lg border p-4 text-left transition-colors ${selected ? 'border-primary bg-primary/5 ring-2 ring-primary/20' : 'bg-background hover:bg-muted'}`}
                    >
                      <span className="block font-semibold">
                        {option.type === 'slug' ? 'Product slug page' : 'URL click-through product'}
                      </span>
                      <span className="mt-1 block text-sm text-muted-foreground">
                        {option.tier} · {option.id ? 'Replace ' + option.name : '1 unused paid slot'}
                      </span>
                      <span className="mt-2 block text-xs font-medium text-primary">
                        {selected ? 'Currently selected' : 'Select and open form'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <label className="block text-sm font-medium">
              Product name
              <input
                value={form.productName || ''}
                onChange={(event) => set('productName', event.target.value)}
                className="mt-1 block w-full rounded border bg-background px-3 py-2"
              />
            </label>
            <div>
              <p className="mb-2 text-sm font-medium">
                Product image for this {type === 'slug' ? 'slug page' : 'click-through listing'}
              </p>
              <UploadButton
                key={selection}
                endpoint="productAddonImage"
                input={{ tier, type, replacementId: replacementId || undefined }}
                onClientUploadComplete={(files) => {
                  if (files[0]) {
                    setImageUrl(files[0].ufsUrl);
                    toast.success('Product image uploaded');
                  }
                }}
                onUploadError={(error) => {
                  toast.error(error.message);
                }}
              />
              {type === 'clickThrough' && imageUrl && (
                <Image
                  src={imageUrl}
                  alt="Uploaded product preview"
                  width={180}
                  height={180}
                  className="mt-3 h-44 w-44 rounded object-contain"
                  unoptimized
                />
              )}
            </div>
            {type === 'clickThrough' ? (
              <label className="block text-sm font-medium">
                HTTPS click-through URL
                <input
                  type="url"
                  placeholder="https://advertiser.example/product"
                  value={form.targetUrl || ''}
                  onChange={(event) => set('targetUrl', event.target.value)}
                  className="mt-1 block w-full rounded border bg-background px-3 py-2"
                />
              </label>
            ) : (
              <div className="space-y-3">
                <label className="block text-sm font-medium">
                  Requested product slug
                  <input
                    placeholder="my-product-name"
                    value={form.requestedSlug || ''}
                    onChange={(event) => set('requestedSlug', event.target.value)}
                    className="mt-1 block w-full rounded border bg-background px-3 py-2"
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="text-sm font-medium">
                    Price
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={form.price || ''}
                      onChange={(event) => set('price', event.target.value)}
                      className="mt-1 block w-full rounded border bg-background px-3 py-2"
                    />
                  </label>
                  <label className="text-sm font-medium">
                    Inventory quantity
                    <input
                      type="number"
                      min="1"
                      value={form.inventory || ''}
                      onChange={(event) => set('inventory', event.target.value)}
                      className="mt-1 block w-full rounded border bg-background px-3 py-2"
                    />
                  </label>
                  <label className="text-sm font-medium">
                    Shipping fee
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.shippingFee || ''}
                      onChange={(event) => set('shippingFee', event.target.value)}
                      className="mt-1 block w-full rounded border bg-background px-3 py-2"
                    />
                  </label>
                </div>
                <label className="block text-sm font-medium">
                  Product details
                  <textarea
                    rows={5}
                    value={form.description || ''}
                    onChange={(event) => set('description', event.target.value)}
                    className="mt-1 block w-full rounded border bg-background px-3 py-2"
                  />
                </label>
                <div>
                  <p className="text-sm font-medium">Specifications</p>
                  <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {specificationFields.map((key) => (
                      <label key={key} className="text-sm capitalize">
                        {key.replace(/([A-Z])/g, ' $1')}
                        <input
                          value={form[key] || ''}
                          onChange={(event) => set(key, event.target.value)}
                          className="mt-1 block w-full rounded border bg-background px-3 py-2"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )}
            <fieldset>
              <legend className="text-sm font-medium">Optional product frame</legend>
              <div className="mt-2 grid gap-3 sm:grid-cols-3">
                {(
                  [
                    ['none', 'No frame', ''],
                    ['frameAD1', 'Frame 1', '/images/frameAD1.svg'],
                    ['framead2', 'Frame 2', '/images/framead2.svg'],
                  ] as const
                ).map(([value, label, src]) => (
                  <label
                    key={value}
                    className={`cursor-pointer rounded border p-3 text-sm ${frame === value ? 'border-primary ring-2 ring-primary/20' : ''}`}
                  >
                    <input type="radio" checked={frame === value} onChange={() => setFrame(value)} /> {label}
                    {src ? (
                      <Image
                        src={src}
                        alt={`${label} preview`}
                        width={180}
                        height={180}
                        className="mt-2 h-40 w-full object-contain"
                      />
                    ) : (
                      <div className="mt-2 flex h-40 items-center justify-center bg-muted text-muted-foreground">
                        Unframed
                      </div>
                    )}
                  </label>
                ))}
              </div>
            </fieldset>
            {type === 'slug' && (
              <SlugProductPreview
                imageUrl={imageUrl}
                productName={form.productName}
                price={form.price}
                frame={frame}
                requestedSlug={form.requestedSlug}
              />
            )}
            <Button disabled={busy || !imageUrl} onClick={submit}>
              {busy ? 'Submitting…' : 'Submit product for admin approval'}
            </Button>
          </CardContent>
        </Card>
      )}
    </section>
  );
}
