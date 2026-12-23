import Link from 'next/link';

export default function PaymentStatus({ failed }: { failed: boolean }) {
  return (
    <div className="mx-auto max-w-xl space-y-4 rounded-xl border bg-card p-8 text-center">
      <h1 className="text-2xl font-bold">
        {failed ? 'Payment unsuccessful' : 'Waiting for payment confirmation'}
      </h1>
      <p>
        {failed
          ? 'Stripe could not complete this payment. You can start a new checkout from your advertiser account.'
          : 'Your purchase will activate once Stripe confirms payment. Refresh this page to check again before starting another payment.'}
      </p>
      <Link className="inline-block underline" href="/advertiser">
        Go to advertiser dashboard
      </Link>
    </div>
  );
}
