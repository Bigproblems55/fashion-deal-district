'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { reviewSponsoredProduct } from '@/lib/actions/sponsored-product.actions';
import SponsoredProductCard, { type SponsoredProductDisplay } from '@/components/sponsored-product-card';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';

type Submission = SponsoredProductDisplay & { advertiserName: string };

export default function SponsoredProductReviewList({ submissions }: { submissions: Submission[] }) {
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function review(sponsoredProductId: string, decision: 'approve' | 'deny') {
    setBusyId(sponsoredProductId);
    startTransition(async () => {
      const result = await reviewSponsoredProduct({ sponsoredProductId, decision, reason: reasons[sponsoredProductId] });
      setBusyId(null);
      if (!result.success) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
    });
  }

  if (submissions.length === 0) return <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">There are no sponsored products awaiting approval.</p>;

  return <div className="grid gap-6">{submissions.map((submission) => <Card key={submission.id}>
    <CardHeader><CardTitle>{submission.advertiserName} · Platinum sponsored product</CardTitle></CardHeader>
    <CardContent className="space-y-4">
      <SponsoredProductCard product={submission} preview />
      <dl className="grid gap-2 text-sm sm:grid-cols-2"><div><dt className="font-medium">Product name</dt><dd>{submission.productName}</dd></div><div><dt className="font-medium">Selected frame</dt><dd>{submission.frame ? (submission.frame === 'frameAD1' ? 'Frame 1' : 'Frame 2') : 'No frame'}</dd></div><div className="sm:col-span-2"><dt className="font-medium">Click-through URL</dt><dd className="break-all"><a className="text-primary underline" href={submission.targetUrl} target="_blank" rel="noopener noreferrer">{submission.targetUrl}</a></dd></div></dl>
      <div className="space-y-2"><label className="text-sm font-medium" htmlFor={`product-denial-${submission.id}`}>Reason for denial</label><Textarea id={`product-denial-${submission.id}`} value={reasons[submission.id] || ''} onChange={(event) => setReasons((current) => ({ ...current, [submission.id]: event.target.value }))} placeholder="Required only when denying a product" maxLength={1000} /></div>
      <div className="flex gap-3"><Button disabled={pending && busyId === submission.id} onClick={() => review(submission.id, 'approve')}>Approve</Button><Button variant="destructive" disabled={(pending && busyId === submission.id) || (reasons[submission.id]?.trim().length || 0) < 5} onClick={() => review(submission.id, 'deny')}>Deny</Button></div>
    </CardContent>
  </Card>)}</div>;
}
