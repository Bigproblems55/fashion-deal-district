import { refundOrder } from '../lib/order-refund';
import { getStripeServer } from '../lib/stripe-server';

jest.mock('../lib/stripe-server');
jest.mock('../lib/paypal', () => ({ generateAccessToken: async () => 'test-token' }));
const retrieve = jest.fn();
const create = jest.fn();
const checkRefund = jest.fn();
const order = { id: 'order1', method: 'Stripe', paid: true, amount: 2400, paymentId: 'pi_123' };
beforeEach(() => {
  jest.mocked(getStripeServer).mockReturnValue({ paymentIntents: { retrieve }, refunds: { create, retrieve: checkRefund } } as unknown as ReturnType<typeof getStripeServer>);
  retrieve.mockResolvedValue({ id: 'pi_123', metadata: { orderId: order.id }, amount: 2400, amount_received: 2400, currency: 'usd', status: 'succeeded' });
});
test('refunds the original verified charge using a stable retry key', async () => {
  create.mockResolvedValue({ id: 're_1', status: 'pending' });
  await expect(refundOrder(order)).resolves.toEqual({ complete: false, refundId: 're_1' });
  expect(create).toHaveBeenCalledWith({ payment_intent: 'pi_123', amount: 2400, metadata: { orderId: 'order1' } }, { idempotencyKey: 'cancel-order1' });
  checkRefund.mockResolvedValue({ id: 're_1', status: 'succeeded' });
  await expect(refundOrder({ ...order, refundId: 're_1' })).resolves.toEqual({ complete: true, refundId: 're_1' });
  expect(create).toHaveBeenCalledTimes(1);
});
test('refunds a legacy PayPal order using its capture, not its checkout ID', async () => {
  const request = jest.spyOn(global, 'fetch')
    .mockResolvedValueOnce(Response.json({ id: 'checkout', purchase_units: [{ payments: {
      captures: [{ id: 'capture', amount: { currency_code: 'USD', value: '24.00' } }],
    } }] }))
    .mockResolvedValueOnce(Response.json({ id: 'refund', status: 'COMPLETED' }));
  try {
    await expect(refundOrder({ ...order, method: 'PayPal', paymentId: 'checkout' }))
      .resolves.toEqual({ complete: true, refundId: 'refund' });
    expect(request.mock.calls[1][0]).toEqual(expect.stringContaining('/captures/capture/refund'));
    expect(request.mock.calls[1][1]?.method).toBe('POST');
  } finally { request.mockRestore(); }
});
test('rejects a charge belonging to a different order', async () => {
  await expect(refundOrder({ ...order, id: 'order2' })).rejects.toThrow('does not match');
  expect(create).not.toHaveBeenCalled();
});
test('does not contact a payment provider for an unpaid order without a payment attempt', async () => {
  await expect(refundOrder({ ...order, paid: false, paymentId: undefined })).resolves.toEqual({ complete: true });
  expect(getStripeServer).not.toHaveBeenCalled();
});
