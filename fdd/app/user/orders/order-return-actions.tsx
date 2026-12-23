'use client';

import Link from 'next/link';
import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { waiveOrderReturn } from '@/lib/actions/return.actions';

const RETURN_WINDOW_MS = 30 * 24 * 60 * 60 * 1_000;

function getTimeLeft(deadline: number) {
  const milliseconds = Math.max(0, deadline - Date.now());
  return {
    milliseconds,
    days: Math.floor(milliseconds / 86_400_000),
    hours: Math.floor((milliseconds % 86_400_000) / 3_600_000),
    minutes: Math.floor((milliseconds % 3_600_000) / 60_000),
  };
}

export default function OrderReturnActions({
  orderId,
  deliveredAt,
}: {
  orderId: string;
  deliveredAt: string | Date;
}) {
  const router = useRouter();
  const deadline = new Date(deliveredAt).getTime() + RETURN_WINDOW_MS;
  const [timeLeft, setTimeLeft] = useState(() => getTimeLeft(deadline));
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const timer = window.setInterval(() => setTimeLeft(getTimeLeft(deadline)), 60_000);
    return () => window.clearInterval(timer);
  }, [deadline]);

  const declineReturn = () => {
    if (!window.confirm('Confirm that you do not need a return or refund? This closes the return window and cannot be undone.')) return;
    startTransition(async () => {
      const result = await waiveOrderReturn(orderId);
      if (!result.success) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      router.refresh();
    });
  };

  if (timeLeft.milliseconds <= 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        nativeButton={false}
        size="sm"
        render={<Link href={`/order/${orderId}?startReturn=1#returns`} />}
      >
        Return / refund
      </Button>
      <span className="whitespace-nowrap text-xs font-medium text-muted-foreground" aria-live="polite">
        {timeLeft.days}d {timeLeft.hours}h {timeLeft.minutes}m left
      </span>
      <Button variant="outline" size="sm" disabled={isPending} onClick={declineReturn}>
        {isPending ? 'Closing…' : 'No return needed'}
      </Button>
    </div>
  );
}
