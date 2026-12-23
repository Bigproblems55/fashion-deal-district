'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createCoupon } from '@/lib/actions/coupon.actions';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

export default function CouponForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [code, setCode] = useState('');
  const [percentOff, setPercentOff] = useState(15);
  const [availableAt, setAvailableAt] = useState('');
  const [expiresAt, setExpiresAt] = useState('');

  return (
    <form className="space-y-5" onSubmit={(event) => {
      event.preventDefault();
      startTransition(async () => {
        const result = await createCoupon({ code, percentOff, availableAt, expiresAt });
        if (!result.success) {
          toast.error(result.message);
          return;
        }
        toast.success(result.message);
        router.push('/admin/codes');
      });
    }}>
      <div className="space-y-2"><label htmlFor="code" className="text-sm font-medium">Code name</label><input id="code" required maxLength={40} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="SUMMER25" className="h-10 w-full border-b bg-transparent px-2 uppercase" /></div>
      <div className="space-y-2"><label htmlFor="percent" className="text-sm font-medium">Percentage off</label><input id="percent" required type="number" min={1} max={100} value={percentOff} onChange={(e) => setPercentOff(Number(e.target.value))} className="h-10 w-full border-b bg-transparent px-2" /></div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2"><label htmlFor="available" className="text-sm font-medium">Availability date</label><input id="available" required type="datetime-local" value={availableAt} onChange={(e) => setAvailableAt(e.target.value)} className="h-10 w-full border-b bg-transparent px-2" /></div>
        <div className="space-y-2"><label htmlFor="expires" className="text-sm font-medium">Expiration date</label><input id="expires" required type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className="h-10 w-full border-b bg-transparent px-2" /></div>
      </div>
      <Button type="submit" disabled={isPending}>{isPending ? 'Creating…' : 'Create Code'}</Button>
    </form>
  );
}
