'use client';
import TakeDownAd from './take-down-ad';

import { Fragment, useState } from 'react';
import Image from 'next/image';
import { toast } from 'sonner';
import { UploadButton } from '@/lib/uploadthing';
import { resizeImageFiles } from '@/lib/resize-image';
import { createAdvertiserCampaign } from '@/lib/actions/advertiser-campaign.actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { CampaignPlacement, SubscriptionTier } from '@/lib/advertiser-subscriptions';
import SponsoredProductManager, { type SponsoredProduct } from './sponsored-product-manager';
import DiamondProductManager from './diamond-product-manager';

type Spec = {
  tier: SubscriptionTier;
  placementSlot: CampaignPlacement;
  width: number;
  height: number;
  placement: string;
};
type Campaign = {
  id: string;
  tier: string;
  placement: string;
  imageUrl: string;
  width: number;
  height: number;
  targetUrl: string | null;
  status: string;
  denialReason: string | null;
};

export default function CampaignManager({
  specs,
  campaigns,
  sponsoredProduct,
  diamondProduct,
  diamondSettings,
}: {
  specs: Spec[];
  campaigns: Campaign[];
  sponsoredProduct: SponsoredProduct | null;
  diamondProduct: React.ComponentProps<typeof DiamondProductManager>['existing'];
  diamondSettings: React.ComponentProps<typeof DiamondProductManager>['settings'];
}) {
  const [uploads, setUploads] = useState<Record<string, string>>({});
  const [sizes, setSizes] = useState<Record<string, { width: number; height: number }>>({});
  const [busy, setBusy] = useState<string | null>(null);

  async function submit(spec: Spec) {
    const key = `${spec.tier}:${spec.placementSlot}`;
    const imageUrl = uploads[key];
    const size = sizes[key];
    if (!imageUrl || !size) return toast.error('Upload a banner image first');
    setBusy(key);
    const result = await createAdvertiserCampaign({
      tier: spec.tier,
      placement: spec.placementSlot,
      imageUrl,
      ...size,
      targetUrl: (document.getElementById(`campaign-link-${key}`) as HTMLInputElement)?.value,
    });
    setBusy(null);
    if (!result.success) return toast.error(result.message);
    toast.success(result.message);
    window.location.reload();
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold">Campaign uploads</h2>
        <p className="text-sm text-muted-foreground">
          Submit each banner included with your active tiers for admin approval. It will not appear on the site
          until an admin approves it.
        </p>
      </div>
      {specs.map((spec) => {
        const key = `${spec.tier}:${spec.placementSlot}`;
        const campaign = campaigns.find(
          (item) => item.tier === spec.tier && item.placement === spec.placementSlot,
        );
        return (
          <Fragment key={key}>
            <Card>
              <CardHeader>
                <CardTitle>
                  {spec.tier} · {spec.placement}
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Maximum {spec.width} × {spec.height} px
                </p>
              </CardHeader>
              <CardContent>
                {campaign?.status === 'approved' ? (
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-green-700">
                      Approved campaign ({campaign.width} × {campaign.height} px)
                    </p>
                    <Image
                      src={campaign.imageUrl}
                      alt={`${spec.tier} advertising banner`}
                      width={campaign.width}
                      height={campaign.height}
                      className="max-h-40 w-auto max-w-full rounded object-contain"
                      unoptimized
                    />
                    {campaign.targetUrl && (
                      <a
                        className="block break-all text-sm text-primary underline"
                        href={campaign.targetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {campaign.targetUrl}
                      </a>
                    )}
                    <TakeDownAd id={campaign.id} kind="banner" name={spec.tier + ' ' + spec.placement} />
                  </div>
                ) : campaign?.status === 'pending' ? (
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-amber-700">Awaiting admin approval</p>
                    <Image
                      src={campaign.imageUrl}
                      alt={`${spec.tier} banner awaiting approval`}
                      width={campaign.width}
                      height={campaign.height}
                      className="max-h-40 w-auto max-w-full rounded object-contain"
                      unoptimized
                    />
                    <p className="text-sm">
                      Requested size: {campaign.width} × {campaign.height} px
                    </p>
                    {campaign.targetUrl && (
                      <p className="break-all text-sm">Click-through URL: {campaign.targetUrl}</p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {campaign?.status === 'withdrawn' && (
                      <p className="text-sm font-medium">
                        Offline. Upload a replacement banner for admin approval.
                      </p>
                    )}
                    {campaign?.status === 'denied' && (
                      <div className="rounded border border-destructive/40 bg-destructive/5 p-3">
                        <p className="font-medium text-destructive">Banner denied</p>
                        <p className="mt-1 text-sm">{campaign.denialReason}</p>
                        <p className="mt-2 text-sm text-muted-foreground">
                          Correct the issue and submit a new banner for approval.
                        </p>
                      </div>
                    )}
                    <label className="block text-sm">
                      Banner width in pixels
                      <input
                        className="mt-1 block w-full rounded border bg-background px-3 py-2"
                        type="number"
                        min={1}
                        max={spec.width}
                        placeholder={`Up to ${spec.width}`}
                        value={sizes[key]?.width ?? ''}
                        onChange={(event) =>
                          setSizes((old) => ({
                            ...old,
                            [key]: { width: Number(event.target.value), height: old[key]?.height ?? spec.height },
                          }))
                        }
                      />
                    </label>
                    <label className="block text-sm">
                      Banner height in pixels
                      <input
                        className="mt-1 block w-full rounded border bg-background px-3 py-2"
                        type="number"
                        min={1}
                        max={spec.height}
                        placeholder={`Up to ${spec.height}`}
                        value={sizes[key]?.height ?? ''}
                        onChange={(event) =>
                          setSizes((old) => ({
                            ...old,
                            [key]: { width: old[key]?.width ?? spec.width, height: Number(event.target.value) },
                          }))
                        }
                      />
                    </label>
                    <UploadButton
                      endpoint="advertiserBanner"
                      input={{ tier: spec.tier, placement: spec.placementSlot }}
                      onBeforeUploadBegin={(files) => {
                        const size = sizes[key];
                        if (!size) throw new Error('Enter the banner width and height before uploading');
                        return resizeImageFiles(files, size.width, size.height);
                      }}
                      onClientUploadComplete={(files) => {
                        if (files[0]) {
                          setUploads((old) => ({ ...old, [key]: files[0].ufsUrl }));
                          toast.success(
                            `Banner resized to ${sizes[key].width} × ${sizes[key].height} px and uploaded`,
                          );
                        }
                      }}
                      onUploadError={(error) => {
                        toast.error(error.message);
                      }}
                    />
                    <label className="block text-sm">
                      Click-through link (optional)
                      <input
                        id={`campaign-link-${key}`}
                        type="url"
                        defaultValue={campaign?.targetUrl ?? ''}
                        placeholder="https://example.com"
                        className="mt-1 block w-full rounded border bg-background px-3 py-2"
                      />
                    </label>
                    <Button disabled={!uploads[key] || busy === key} onClick={() => submit(spec)}>
                      {busy === key ? 'Submitting…' : 'Submit for approval'}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
            {spec.tier === 'Platinum' && spec.placementSlot === 'search-top' && (
              <SponsoredProductManager key={sponsoredProduct?.status} product={sponsoredProduct} />
            )}
            {spec.tier === 'Diamond' && spec.placementSlot === 'search-top' && (
              <DiamondProductManager
                key={diamondProduct?.status}
                existing={diamondProduct}
                settings={diamondSettings}
              />
            )}
          </Fragment>
        );
      })}
    </section>
  );
}
