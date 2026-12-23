'use client';
import TakeDownAd from './take-down-ad';

import { useState } from 'react';
import Image from 'next/image';
import { toast } from 'sonner';
import { UploadButton } from '@/lib/uploadthing';
import { submitSponsoredProduct } from '@/lib/actions/sponsored-product.actions';
import SponsoredProductCard from '@/components/sponsored-product-card';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export type SponsoredProduct = {
  id: string;
  productName: string;
  imageUrl: string;
  targetUrl: string;
  frame: string | null;
  status: string;
  denialReason: string | null;
};

const frameOptions = [
  { value: 'none', label: 'No frame', image: null },
  { value: 'frameAD1', label: 'Frame 1', image: '/images/frameAD1.svg' },
  { value: 'framead2', label: 'Frame 2', image: '/images/framead2.svg' },
] as const;

export default function SponsoredProductManager({ product }: { product: SponsoredProduct | null }) {
  const [imageUrl, setImageUrl] = useState(product?.status === 'denied' ? product.imageUrl : '');
  const [productName, setProductName] = useState(product?.productName ?? '');
  const [targetUrl, setTargetUrl] = useState(product?.targetUrl ?? '');
  const [frame, setFrame] = useState<(typeof frameOptions)[number]['value']>(
    product?.status === 'denied' && (product.frame === 'frameAD1' || product.frame === 'framead2')
      ? product.frame
      : 'none',
  );
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    try {
      const result = await submitSponsoredProduct({ productName, imageUrl, targetUrl, frame });
      if (!result.success) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      window.location.reload();
    } catch (error) {
      const message =
        error instanceof Error && error.message !== 'An unexpected response was received from the server.'
          ? error.message
          : 'The server could not process the submission. Please try again.';
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold">Platinum sponsored product</h2>
        <p className="text-sm text-muted-foreground">
          Promote one product above the standard product results. Clicking it opens your external link instead of a
          product page.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Sponsored product listing</CardTitle>
        </CardHeader>
        <CardContent>
          {product?.status === 'approved' && (
            <div className="space-y-3">
              <p className="font-medium text-green-700">Approved and currently promoted</p>
              <SponsoredProductCard product={product} preview />
              <TakeDownAd id={product.id} kind="sponsored" name={product.productName} />
            </div>
          )}
          {product?.status === 'pending' && (
            <div className="space-y-3">
              <p className="font-medium text-amber-700">Awaiting admin approval</p>
              <SponsoredProductCard product={product} preview />
            </div>
          )}
          {(!product || ['denied', 'withdrawn'].includes(product.status)) && (
            <div className="space-y-5">
              {product?.status === 'withdrawn' && (
                <p className="text-sm font-medium">
                  Offline. Upload a replacement and submit it for admin approval.
                </p>
              )}
              {product?.status === 'denied' && (
                <div className="rounded border border-destructive/40 bg-destructive/5 p-3">
                  <p className="font-medium text-destructive">Product listing denied</p>
                  <p className="mt-1 text-sm">{product.denialReason}</p>
                  <p className="mt-2 text-sm text-muted-foreground">Update the listing and submit it again.</p>
                </div>
              )}
              <label className="block text-sm font-medium">
                Product name
                <input
                  className="mt-1 block w-full rounded border bg-background px-3 py-2"
                  maxLength={120}
                  value={productName}
                  onChange={(event) => setProductName(event.target.value)}
                />
              </label>
              <div className="space-y-2">
                <p className="text-sm font-medium">Product image</p>
                <UploadButton
                  endpoint="sponsoredProductImage"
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
                {imageUrl && (
                  <Image
                    src={imageUrl}
                    alt="Uploaded product preview"
                    width={200}
                    height={200}
                    className="h-40 w-40 rounded border object-contain"
                    unoptimized
                  />
                )}
              </div>
              <label className="block text-sm font-medium">
                Click-through URL
                <input
                  type="url"
                  placeholder="https://example.com/product"
                  className="mt-1 block w-full rounded border bg-background px-3 py-2"
                  value={targetUrl}
                  onChange={(event) => setTargetUrl(event.target.value)}
                />
              </label>
              <fieldset>
                <legend className="text-sm font-medium">Optional product frame</legend>
                <p className="mb-3 text-xs text-muted-foreground">Choose a frame or decline to use one.</p>
                <div className="grid gap-3 sm:grid-cols-3">
                  {frameOptions.map((option) => (
                    <label
                      key={option.value}
                      className={`cursor-pointer rounded-lg border p-3 ${frame === option.value ? 'border-primary ring-2 ring-primary/20' : ''}`}
                    >
                      <input
                        type="radio"
                        name="product-frame"
                        value={option.value}
                        checked={frame === option.value}
                        onChange={() => setFrame(option.value)}
                        className="mr-2"
                      />
                      <span className="text-sm font-medium">{option.label}</span>
                      {option.image ? (
                        <Image
                          src={option.image}
                          alt={`${option.label} preview`}
                          width={160}
                          height={190}
                          className="mt-2 h-40 w-full object-contain"
                        />
                      ) : (
                        <div className="mt-2 flex h-40 items-center justify-center rounded bg-muted text-xs text-muted-foreground">
                          Unframed
                        </div>
                      )}
                    </label>
                  ))}
                </div>
              </fieldset>
              {imageUrl && productName.trim() && targetUrl.startsWith('https://') && (
                <div>
                  <p className="mb-2 text-sm font-medium">Listing preview</p>
                  <SponsoredProductCard
                    preview
                    product={{
                      id: 'preview',
                      productName,
                      imageUrl,
                      targetUrl,
                      frame: frame === 'none' ? null : frame,
                    }}
                  />
                </div>
              )}
              <Button
                disabled={busy || !imageUrl || !productName.trim() || !targetUrl.startsWith('https://')}
                onClick={submit}
              >
                {busy ? 'Submitting…' : 'Submit product for approval'}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
