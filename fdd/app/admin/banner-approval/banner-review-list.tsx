'use client';

import Image from 'next/image';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { reviewAdvertiserCampaign } from '@/lib/actions/advertiser-campaign.actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';

type Submission = {
  id: string;
  tier: string;
  placement: string;
  imageUrl: string;
  width: number;
  height: number;
  targetUrl: string | null;
  advertiserName: string;
};

export default function BannerReviewList({ submissions }: { submissions: Submission[] }) {
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function review(campaignId: string, decision: 'approve' | 'deny') {
    setBusyId(campaignId);
    startTransition(async () => {
      const result = await reviewAdvertiserCampaign({ campaignId, decision, reason: reasons[campaignId] });
      setBusyId(null);
      if (!result.success) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
    });
  }

  if (submissions.length === 0) {
    return <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">There are no banners awaiting approval.</p>;
  }

  return <div className="grid gap-6">
    {submissions.map((submission) => <Card key={submission.id}>
      <CardHeader>
        <CardTitle>{submission.advertiserName} · {submission.tier} · {submission.placement === 'search-sidebar' ? 'Search sidebar' : submission.placement === 'search-top' ? 'Search page top' : 'Primary placement'}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Image src={submission.imageUrl} alt={`${submission.tier} banner submitted by ${submission.advertiserName}`} width={submission.width} height={submission.height} className="h-auto max-h-[32rem] w-auto max-w-full rounded border object-contain" unoptimized />
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div><dt className="font-medium">Stated size</dt><dd>{submission.width} × {submission.height} px</dd></div>
          <div><dt className="font-medium">Click-through URL</dt><dd className="break-all">{submission.targetUrl ? <a className="text-primary underline" href={submission.targetUrl} target="_blank" rel="noopener noreferrer">{submission.targetUrl}</a> : 'None'}</dd></div>
        </dl>
        <div className="space-y-2">
          <label className="text-sm font-medium" htmlFor={`denial-reason-${submission.id}`}>Reason for denial</label>
          <Textarea id={`denial-reason-${submission.id}`} value={reasons[submission.id] || ''} onChange={(event) => setReasons((current) => ({ ...current, [submission.id]: event.target.value }))} placeholder="Required only when denying a banner" maxLength={1000} />
        </div>
        <div className="flex gap-3">
          <Button disabled={pending && busyId === submission.id} onClick={() => review(submission.id, 'approve')}>Approve</Button>
          <Button variant="destructive" disabled={(pending && busyId === submission.id) || (reasons[submission.id]?.trim().length || 0) < 5} onClick={() => review(submission.id, 'deny')}>Deny</Button>
        </div>
      </CardContent>
    </Card>)}
  </div>;
}
