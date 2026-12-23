'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { requestOrderReturn, retryReturnShipment, waiveOrderReturn } from '@/lib/actions/return.actions';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';

type ReturnableItem = {
  productId: string;
  name: string;
  qty: number;
  price: string;
};

type ExistingReturn = {
  status: string;
  refundSubtotal: string;
  shippingDeduction: string;
  trackingNumber: string;
  returnAddress: string | null;
  createdAt: string | Date;
};

type Selection = Record<string, { selected: boolean; quantity: number; reason: string }>;

function remainingUntil(deadline: number) {
  const milliseconds = Math.max(0, deadline - Date.now());
  return {
    milliseconds,
    days: Math.floor(milliseconds / 86_400_000),
    hours: Math.floor((milliseconds % 86_400_000) / 3_600_000),
    minutes: Math.floor((milliseconds % 3_600_000) / 60_000),
    seconds: Math.floor((milliseconds % 60_000) / 1_000),
  };
}

export default function ReturnPanel({
  orderId,
  deliveredAt,
  items,
  existingReturn,
  returnDeclinedAt,
  startOpen,
}: {
  orderId: string;
  deliveredAt: string | Date;
  items: ReturnableItem[];
  existingReturn: ExistingReturn | null;
  returnDeclinedAt: string | Date | null;
  startOpen: boolean;
}) {
  const router = useRouter();
  const deadline = useMemo(() => new Date(deliveredAt).getTime() + 30 * 86_400_000, [deliveredAt]);
  const [remaining, setRemaining] = useState(() => remainingUntil(deadline));
  const [open, setOpen] = useState(startOpen && !existingReturn);
  const [isPending, startTransition] = useTransition();
  const [selection, setSelection] = useState<Selection>(() =>
    Object.fromEntries(items.map((item) => [item.productId, { selected: false, quantity: 1, reason: '' }]))
  );

  useEffect(() => {
    const update = () => setRemaining(remainingUntil(deadline));
    update();
    const timer = window.setInterval(update, 1_000);
    return () => window.clearInterval(timer);
  }, [deadline]);

  const selectedItems = items.filter((item) => selection[item.productId]?.selected);
  const subtotal = selectedItems.reduce(
    (total, item) => total + Number(item.price) * selection[item.productId].quantity,
    0
  );

  if (existingReturn) {
    const netRefund = Number(existingReturn.refundSubtotal) - Number(existingReturn.shippingDeduction);
    return (
      <Card>
        <CardContent className="space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl">Return requested</h2>
              <p className="text-sm text-muted-foreground">
                {formatDateTime(new Date(existingReturn.createdAt)).dateTime} · Status: {existingReturn.status.replaceAll('_', ' ')}
              </p>
            </div>
            {existingReturn.status === 'NEEDS_RESHIPMENT' ? (
              <Button
                disabled={isPending || netRefund <= 0}
                onClick={() => startTransition(async () => {
                  const result = await retryReturnShipment(orderId);
                  if (!result.success) toast.error(result.message);
                  else {
                    toast.success(result.message);
                    router.refresh();
                  }
                })}
              >
                Try another shipment
              </Button>
            ) : existingReturn.status !== 'CREDITED' && existingReturn.returnAddress ? (
              <Button nativeButton={false} render={<Link href={`/order/${orderId}/return-label`} />}>Print prepaid label</Button>
            ) : null}
          </div>
          {!existingReturn.returnAddress && existingReturn.status !== 'CREDITED' && (
            <div className="border-l-4 border-primary bg-muted p-4" role="status">
              <p className="font-medium">We’re preparing your return address.</p>
              <p className="mt-1 text-sm text-muted-foreground">
                An administrator will provide it within 24 hours. Once it is ready, return here to print your prepaid shipping label and follow the packing and shipping instructions.
              </p>
            </div>
          )}
          {existingReturn.returnAddress && existingReturn.status !== 'CREDITED' && (
            <div className="bg-muted p-4 text-sm">
              <p className="font-medium">Your return is ready to ship.</p>
              <p className="mt-1 text-muted-foreground">Print the prepaid label to see the return address and complete packing and shipping instructions.</p>
            </div>
          )}
          <div className="grid gap-2 text-sm sm:grid-cols-2">
            <p><span className="font-medium">Tracking:</span> {existingReturn.trackingNumber}</p>
            <p><span className="font-medium">Expected account credit:</span> {formatCurrency(netRefund)}</p>
          </div>
          <p className="text-sm text-muted-foreground">
            {existingReturn.status === 'CREDITED'
              ? 'The return passed inspection and the credit has been added to your account.'
              : existingReturn.status === 'NEEDS_RESHIPMENT'
                ? 'The package was returned by the company or carrier. The shipping and handling shown above was deducted; choose whether you want another shipment attempt.'
                : 'Credit is added after inspection. Any shipping and handling charged for a carrier- or company-returned package is deducted before another shipment attempt.'}
          </p>
        </CardContent>
      </Card>
    );
  }

  if (returnDeclinedAt || remaining.milliseconds <= 0) return null;

  const submitReturn = () => {
    const payload = selectedItems.map((item) => ({
      productId: item.productId,
      quantity: selection[item.productId].quantity,
      reason: selection[item.productId].reason,
    }));
    startTransition(async () => {
      const result = await requestOrderReturn({ orderId, items: payload });
      if (!result.success) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      setOpen(false);
      router.refresh();
    });
  };

  const waiveReturn = () => {
    if (!window.confirm('Close the return window for this order? This cannot be undone.')) return;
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

  return (
    <Card>
      <CardContent className="space-y-4 p-6">
        <div>
          <h2 className="text-xl">30-day returns</h2>
          <p className="text-sm text-muted-foreground">Time left to start a return</p>
          <p className="mt-1 font-mono text-lg" aria-live="polite">
            {remaining.days}d {remaining.hours}h {remaining.minutes}m {remaining.seconds}s
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button />}>Return items</DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle>Choose items to return</DialogTitle>
                <DialogDescription>
                  Select each item, its quantity, and explain why it is being returned.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-5">
                {items.map((item) => {
                  const value = selection[item.productId];
                  return (
                    <div key={item.productId} className="space-y-3 border-b pb-5 last:border-0">
                      <label className="flex items-start gap-3">
                        <Checkbox
                          checked={value.selected}
                          onCheckedChange={(checked) => setSelection((current) => ({
                            ...current,
                            [item.productId]: { ...current[item.productId], selected: checked === true },
                          }))}
                        />
                        <span className="flex-1">
                          <span className="font-medium">{item.name}</span>
                          <span className="block text-sm text-muted-foreground">{formatCurrency(item.price)} each</span>
                        </span>
                      </label>
                      {value.selected && (
                        <div className="grid gap-3 pl-7 sm:grid-cols-[8rem_1fr]">
                          <label className="text-sm">
                            Quantity
                            <select
                              className="mt-1 h-10 w-full border-b bg-transparent"
                              value={value.quantity}
                              onChange={(event) => setSelection((current) => ({
                                ...current,
                                [item.productId]: { ...current[item.productId], quantity: Number(event.target.value) },
                              }))}
                            >
                              {Array.from({ length: item.qty }, (_, index) => index + 1).map((quantity) => (
                                <option key={quantity} value={quantity}>{quantity}</option>
                              ))}
                            </select>
                          </label>
                          <label className="text-sm">
                            Reason for return
                            <Textarea
                              value={value.reason}
                              maxLength={500}
                              placeholder="Tell us what happened"
                              onChange={(event) => setSelection((current) => ({
                                ...current,
                                [item.productId]: { ...current[item.productId], reason: event.target.value },
                              }))}
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="rounded-none bg-muted p-4 text-sm">
                <p className="flex justify-between font-medium"><span>Return subtotal</span><span>{formatCurrency(subtotal)}</span></p>
                <p className="mt-2 text-muted-foreground">This amount becomes account credit after the return passes inspection.</p>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button
                  disabled={isPending || selectedItems.length === 0 || selectedItems.some((item) => selection[item.productId].reason.trim().length < 3)}
                  onClick={submitReturn}
                >
                  {isPending ? 'Submitting…' : 'Submit return'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Button variant="outline" disabled={isPending} onClick={waiveReturn}>I do not need a return</Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Closing the return window awards 1 discount point per whole dollar of the item subtotal immediately.
        </p>
      </CardContent>
    </Card>
  );
}
