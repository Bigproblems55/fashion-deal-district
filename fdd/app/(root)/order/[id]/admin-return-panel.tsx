'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { completeOrderReturn, markReturnNeedsReshipment, provideReturnAddress } from '@/lib/actions/return.actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { formatCurrency } from '@/lib/utils';
import { toast } from 'sonner';
import { Textarea } from '@/components/ui/textarea';

export default function AdminReturnPanel({
  orderId,
  status,
  refundSubtotal,
  shippingDeduction,
  returnAddress,
}: {
  orderId: string;
  status: string;
  refundSubtotal: string;
  shippingDeduction: string;
  returnAddress: string | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [address, setAddress] = useState(returnAddress ?? '');
  const netCredit = Number(refundSubtotal) - Number(shippingDeduction);

  const saveAddress = () => startTransition(async () => {
    const result = await provideReturnAddress(orderId, address);
    if (!result.success) toast.error(result.message);
    else {
      toast.success(result.message);
      router.refresh();
    }
  });

  const complete = () => startTransition(async () => {
    const result = await completeOrderReturn(orderId);
    if (!result.success) toast.error(result.message);
    else {
      toast.success(result.message);
      router.refresh();
    }
  });

  const returned = () => {
    const rawAmount = window.prompt('Shipping and handling to deduct from the return subtotal:');
    if (rawAmount === null) return;
    const amount = Number(rawAmount);
    if (!Number.isFinite(amount) || amount <= 0) return toast.error('Enter a valid amount greater than zero.');
    startTransition(async () => {
      const result = await markReturnNeedsReshipment(orderId, amount);
      if (!result.success) toast.error(result.message);
      else {
        toast.success(result.message);
        router.refresh();
      }
    });
  };

  return (
    <Card>
      <CardContent className="space-y-4 p-6">
        <h2 className="text-xl">Manage return</h2>
        <p className="text-sm">Status: {status.replaceAll('_', ' ')}</p>
        <p className="text-sm">Net account credit: {formatCurrency(netCredit)}</p>
        {status !== 'CREDITED' && (
          <div className="space-y-2 border p-4">
            <label className="text-sm font-medium" htmlFor="return-address">Customer return address</label>
            <Textarea
              id="return-address"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              placeholder={'Returns Department\n123 Commerce Street\nCity, State ZIP\nCountry'}
              rows={5}
            />
            <Button disabled={isPending || address.trim().length < 10} onClick={saveAddress}>
              {returnAddress ? 'Update return address' : 'Provide return address'}
            </Button>
          </div>
        )}
        {status !== 'CREDITED' && (
          <div className="flex flex-wrap gap-3">
            <Button disabled={isPending || status === 'NEEDS_RESHIPMENT' || !returnAddress} onClick={complete}>Approve inspection and credit</Button>
            <Button variant="outline" disabled={isPending || status === 'NEEDS_RESHIPMENT'} onClick={returned}>Package returned by carrier/company</Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
