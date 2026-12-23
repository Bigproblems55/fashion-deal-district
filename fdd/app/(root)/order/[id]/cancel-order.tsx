'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { cancelOrder } from '@/lib/actions/cancel-order.actions';

export default function CancelOrder({ id, retry }: { id: string; retry: boolean }) {
  const [message, setMessage] = useState('');
  const [pending, start] = useTransition();
  const router = useRouter();
  return <div className="space-y-2">
    <Button variant="outline" disabled={pending} onClick={() => {
      if (!retry && !window.confirm('Cancel this order? Any card or PayPal payment will be refunded to its original payment method.')) return;
      start(async () => { setMessage(await cancelOrder(id)); router.refresh(); });
    }}>{pending ? 'Processing…' : retry ? 'Check or retry refund' : 'Cancel order'}</Button>
    <p role="status">{message}</p>
  </div>;
}
