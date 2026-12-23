'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { verifyBitcoinTestnetPayment } from '@/lib/actions/order.actions';

export default function BitcoinTestnetPayment({ orderId, address, sats }: { orderId: string; address: string; sats: number }) {
  const [message, setMessage] = useState('');
  const [pending, startTransition] = useTransition();
  const amount = (sats / 100_000_000).toFixed(8);

  return (
    <div className="space-y-3 border p-3 text-sm">
      <p className="font-semibold">Pay with Bitcoin Testnet4</p>
      <p>Send {amount} tBTC ({sats.toLocaleString('en-US')} sats) from a Testnet4 wallet. This is a test order.</p>
      <div className="select-all break-all font-mono text-xs" aria-label="Testnet4 receiving address">{address}</div>
      <Button nativeButton={false} variant="outline" size="sm" render={<a href={`bitcoin:${address}?amount=${amount}`} />}>
        Open wallet
      </Button>
      <Button type="button" size="sm" disabled={pending} onClick={() => startTransition(async () => {
        const result = await verifyBitcoinTestnetPayment(orderId);
        setMessage(result.message);
      })}>
        {pending ? 'Checking…' : 'Check payment'}
      </Button>
      {message && <p role="status">{message}</p>}
    </div>
  );
}
