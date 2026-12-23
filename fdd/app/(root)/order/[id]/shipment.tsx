import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { changeShipment } from '@/lib/actions/shipment.actions';
import { shipmentState } from '@/lib/shipment';
import { formatDateTime } from '@/lib/utils';

export default function Shipment({ order, admin }: {
  order: Parameters<typeof shipmentState>[0] & { id: string };
  admin: boolean;
}) {
  const { status, deadline, overdue, canExtend } = shipmentState(order);
  return (
    <section className="mb-4 space-y-2 rounded-lg border p-4">
      <h2 className="text-lg font-semibold">{status}</h2>
      {order.shipmentTracking && <p className="break-all">Tracking number <strong>{order.shipmentTracking}</strong></p>}
      {status === 'Order complete' && (
        <p>{order.shippingExtendedAt ? 'Extended shipping deadline' : 'Shipping deadline'} · {formatDateTime(deadline).dateTime}.
          {' '}We’ll mark your order shipped when we post your tracking number here.</p>
      )}
      {order.delayRefundRequestedAt && !order.delayRefundedAt && (
        <p>{admin ? 'Do not ship. Issue the full refund through the payment provider and restore any credits and points used before confirming below.' : 'We received your full refund request. Your order will no longer ship.'}</p>
      )}
      <form action={changeShipment.bind(null, order.id)} className="flex flex-wrap items-center gap-3">
        {admin && status === 'Order complete' && <>
          <Input name="tracking" required pattern=".*\S.*" maxLength={100} aria-label="Tracking number" placeholder="Tracking number" className="max-w-xs" />
          <Button type="submit" name="action" value="ship">Post tracking and mark shipped</Button>
        </>}
        {admin && order.delayRefundRequestedAt && !order.delayRefundedAt && <>
          <label><input type="checkbox" required name="confirmed" /> I’ve issued the full refund</label>
          <Button type="submit" name="action" value="refunded">Record refund</Button>
        </>}
        {!admin && overdue && <>
          <p className="w-full">Your shipping deadline has passed. No return is required.</p>

          {canExtend && <Button type="submit" variant="outline" name="action" value="extend">Allow 30 more days from today</Button>}
        </>}
      </form>
    </section>
  );
}
