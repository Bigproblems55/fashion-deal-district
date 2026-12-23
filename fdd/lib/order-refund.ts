import { getStripeServer } from './stripe-server';
import { generateAccessToken } from './paypal';

type RefundInput = {
  id: string; method: string; paymentId?: string; refundId?: string;
  paid: boolean; amount: number;
};

export async function refundOrder(input: RefundInput): Promise<{ complete: boolean; refundId?: string }> {
  const { id, method, paymentId, refundId, paid, amount } = input;
  if (!amount || (!paid && !paymentId)) return { complete: true };
  if (method.toLowerCase() === 'stripe' && paymentId) {
    const stripe = getStripeServer();
    const intent = await stripe.paymentIntents.retrieve(paymentId);
    if (intent.metadata.orderId !== id || intent.currency !== 'usd' || intent.amount !== amount)
      throw new Error('Payment does not match order');
    if (intent.status !== 'succeeded') {
      if (paid) throw new Error('Payment needs review');
      if (intent.status !== 'canceled') await stripe.paymentIntents.cancel(intent.id);
      return { complete: true };
    }
    if (intent.amount_received !== amount) throw new Error('Payment amount mismatch');
    const refund = refundId ? await stripe.refunds.retrieve(refundId) :
      await stripe.refunds.create({ payment_intent: intent.id, amount, metadata: { orderId: id } },
        { idempotencyKey: 'cancel-' + id });
    if (refund.status === 'failed' || refund.status === 'canceled') throw new Error('Refund needs review');
    return { complete: refund.status === 'succeeded', refundId: refund.id };
  }
  if (method.toLowerCase() === 'paypal' && paymentId) {
    const token = await generateAccessToken();
    const base = process.env.PAYPAL_API_URL || 'https://api-m.sandbox.paypal.com';
    const request = async (path: string, refund = false) => {
      const response = await fetch(base + path, {
        cache: 'no-store', method: refund ? 'POST' : 'GET',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', 'PayPal-Request-Id': id },
        ...(refund && { body: JSON.stringify({ amount: { currency_code: 'USD', value: (amount / 100).toFixed(2) } }) }),
      });
      if (!response.ok) throw new Error('PayPal refund needs review');
      return response.json();
    };
    const order = await request('/v2/checkout/orders/' + encodeURIComponent(paymentId));
    const unit = order.purchase_units?.[0];
    if (order.id !== paymentId || (unit?.custom_id && unit.custom_id !== id)) throw new Error('Payment mismatch');
    const capture = unit?.payments?.captures?.[0];
    if (!paid && !capture && ['CREATED', 'APPROVED', 'PAYER_ACTION_REQUIRED'].includes(order.status)) return { complete: true };
    if (!capture?.id || capture.amount?.currency_code !== 'USD' || Math.round(Number(capture.amount.value) * 100) !== amount)
      throw new Error('Capture mismatch');
    const refund = refundId ? await request('/v2/payments/refunds/' + encodeURIComponent(refundId)) :
      await request('/v2/payments/captures/' + encodeURIComponent(capture.id) + '/refund', true);
    if (!refund.id || !['COMPLETED', 'PENDING'].includes(refund.status)) throw new Error('Refund needs review');
    return { complete: refund.status === 'COMPLETED', refundId: refund.id };
  }
  if (!paid) return { complete: true };
  throw new Error('No refundable electronic payment');
}
