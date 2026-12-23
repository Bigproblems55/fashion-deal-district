'use client';

import { useState } from 'react';
import Image from 'next/image';
import { toast } from 'sonner';
import { reviewProductAddon } from '@/lib/actions/advertiser-product-addon-submission.actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';

type Item = { id: string; tier: string; type: string; productName: string; imageUrl: string; targetUrl: string | null; requestedSlug: string | null; price: number | null; inventory: number | null; shippingFee: number | null; description: string | null; specifications: unknown; frame: string | null; advertiserName: string };

export default function ProductAddonReviewList({ items }: { items: Item[] }) {
  const [reasons, setReasons] = useState<Record<string, string>>({});
  if (!items.length) return <p className="rounded border border-dashed p-6">No paid product add-ons awaiting approval.</p>;
  async function review(id: string, decision: 'approve' | 'deny') {
    const result = await reviewProductAddon({ id, decision, reason: reasons[id] });
    if (result.success) toast.success(result.message);
    else toast.error(result.message);
    if (result.success) window.location.reload();
  }
  return <div className="space-y-5">{items.map((item) => <Card key={item.id}><CardHeader><CardTitle>{item.advertiserName} · {item.tier} {item.type === 'slug' ? 'slug product' : 'click-through product'}</CardTitle></CardHeader><CardContent className="space-y-3"><Image src={item.imageUrl} alt={item.productName} width={240} height={240} className="object-contain" unoptimized /><p className="font-semibold">{item.productName}</p>{item.type === 'slug' ? <><p><b>Slug:</b> /product/{item.requestedSlug}</p><p><b>Price:</b> ${item.price} · <b>Inventory:</b> {item.inventory} · <b>Shipping:</b> ${item.shippingFee}</p><p>{item.description}</p><pre className="overflow-auto rounded bg-muted p-3 text-xs">{JSON.stringify(item.specifications, null, 2)}</pre></> : <p><b>Click-through:</b> {item.targetUrl}</p>}<p>Frame: {item.frame || 'None'}</p><Textarea placeholder="Reason required when denying" value={reasons[item.id] || ''} onChange={(event) => setReasons((old) => ({ ...old, [item.id]: event.target.value }))} /><div className="flex gap-2"><Button onClick={() => review(item.id, 'approve')}>Approve</Button><Button variant="destructive" onClick={() => review(item.id, 'deny')}>Deny and return credit</Button></div></CardContent></Card>)}</div>;
}
