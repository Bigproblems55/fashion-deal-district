import { Resend } from 'resend';
import { APP_NAME, SENDER_EMAIL } from '@/lib/constants';
import type { OrderOriginal } from '@/types';
import PurchaseReceiptEmail from './purchase-receipt';
const resend = new Resend(process.env.RESEND_API_KEY);

export const sendPurchaseReceipt = async ({
  order,
}: {
  order: OrderOriginal;
}) => {
  const recipient = order.user?.email || order.guestEmail;
  if (!recipient) return null;
  try {
    const { data, error } = await resend.emails.send({
      from: `${APP_NAME} <${SENDER_EMAIL}>`,
      to: recipient,
      subject: `Order Confirmation ${order.id}`,
      react: <PurchaseReceiptEmail order={order} />,
    });

    if (error) {
      throw new Error(`Resend rejected the purchase receipt: ${error.message}`);
    }

    if (!data?.id) {
      throw new Error('Resend did not return an email ID');
    }

    return data;
  } catch (error) {
    console.error('Failed to send purchase receipt email:', error);
    throw error;
  }
};
