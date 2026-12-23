import { shipmentState } from '../lib/shipment';

const day = 86400000;
const paid = {
  createdAt: new Date(0), isPaid: true, isDelivered: false,
  shippingExtendedAt: null, shipmentTracking: null,
  delayRefundRequestedAt: null, delayRefundedAt: null,
};

test('delay choices open exactly 30 days after payment', () => {
  expect(shipmentState(paid, new Date(30 * day - 1)).overdue).toBe(false);
  expect(shipmentState(paid, new Date(30 * day))).toMatchObject({
    status: 'Order complete', overdue: true, canExtend: true,
  });
});

test('the one extension runs from consent', () => {
  const order = { ...paid, shippingExtendedAt: new Date(32 * day) };
  expect(shipmentState(order, new Date(61 * day)).overdue).toBe(false);
  expect(shipmentState(order, new Date(62 * day))).toMatchObject({ overdue: true, canExtend: false });
});

test.each([
  [{ isPaid: false }, 'Payment pending'],
  [{ shipmentTracking: '123' }, 'Shipped'],
  [{ isDelivered: true }, 'Delivered'],
  [{ delayRefundRequestedAt: new Date() }, 'Canceled · Refund requested'],
  [{ delayRefundedAt: new Date() }, 'Refunded'],
] as const)('closed delay choices for %s', (changes, status) => {
  expect(shipmentState({ ...paid, ...changes }, new Date(90 * day))).toMatchObject({
    status, overdue: false, canExtend: false,
  });
});
