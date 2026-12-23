import Link from 'next/link';
import { notFound } from 'next/navigation';

import { auth } from '@/auth';
import { Button } from '@/components/ui/button';
import { prisma } from '@/db/prisma';
import FeedbackForm from '../feedback-form';
import { cookies } from 'next/headers';

type PayPalPaymentSuccessPageProps = {
  params: Promise<{ id: string }>;
};

const PayPalPaymentSuccessPage = async ({
  params,
}: PayPalPaymentSuccessPageProps) => {
  const { id } = await params;
  const session = await auth();
  const guestAccessToken = session?.user?.id
    ? null
    : (await cookies()).get('guestOrderToken')?.value;
  if (!session?.user?.id && !guestAccessToken) notFound();

  const order = await prisma.order.findFirst({
    where: {
      id,
      ...(session?.user?.id
        ? { userId: session.user.id }
        : { guestAccessToken }),
      isPaid: true,
      paymentMethod: { equals: 'paypal', mode: 'insensitive' },
    },
    select: { feedback: { select: { id: true } } },
  });

  if (!order) notFound();

  return (
    <div className="mx-auto w-full max-w-4xl space-y-8">
      <div className="flex flex-col items-center gap-6">
        <h1 className="h1-bold">Thanks for your order</h1>
        <p>Your PayPal payment was successful.</p>
        <Button
          nativeButton={false}
          render={<Link href={`/order/${id}`}>View Order</Link>}
        />
      </div>
      {!order.feedback && <FeedbackForm orderId={id} />}
    </div>
  );
};

export default PayPalPaymentSuccessPage;
