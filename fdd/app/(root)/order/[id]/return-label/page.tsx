import { auth } from '@/auth';
import { prisma } from '@/db/prisma';
import { formatCurrency } from '@/lib/utils';
import { notFound, redirect } from 'next/navigation';
import PrintLabelButton from './print-label-button';

type LabelItem = { name: string; quantity: number; reason: string };

export default async function ReturnLabelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect(`/sign-in?callbackUrl=${encodeURIComponent(`/order/${id}/return-label`)}`);

  const order = await prisma.order.findFirst({
    where: { id, ...(session.user.role !== 'admin' && { userId: session.user.id }) },
    include: { returnRequest: true },
  });
  if (!order?.returnRequest?.returnAddress) notFound();

  const shipping = order.shippingAddress as {
    fullName?: string;
    streetAddress?: string;
    city?: string;
    postalCode?: string;
    country?: string;
  };
  const items = order.returnRequest.items as LabelItem[];
  const returnAddress = order.returnRequest.returnAddress;

  return (
    <main className="mx-auto max-w-3xl space-y-8 px-4 py-10 print:max-w-none print:p-0">
      <div className="flex items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold">Your prepaid return label</h1>
          <p className="text-muted-foreground">Print the label and attach it securely to the outside of the package.</p>
        </div>
        <PrintLabelButton />
      </div>

      <section className="border-2 border-black bg-white p-8 text-black">
        <div className="flex justify-between border-b-2 border-black pb-5">
          <div>
            <p className="text-xs font-bold uppercase">Prepaid return shipment</p>
            <p className="mt-1 text-2xl font-black">PROSTORE RETURNS</p>
          </div>
          <p className="font-mono text-lg font-bold">{order.returnRequest.trackingNumber}</p>
        </div>
        <div className="grid gap-8 py-7 sm:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase">From</p>
            <p>{shipping.fullName}</p>
            <p>{shipping.streetAddress}</p>
            <p>{shipping.city} {shipping.postalCode}</p>
            <p>{shipping.country}</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase">Ship to</p>
            <p className="mt-1 whitespace-pre-line font-bold">{returnAddress}</p>
          </div>
        </div>
        <div className="border-y-2 border-black py-8 text-center font-mono text-3xl font-black tracking-[0.2em]">
          {order.returnRequest.trackingNumber}
        </div>
        <p className="mt-5 text-xs">Order: {order.id}</p>
      </section>

      <section className="space-y-4 print:break-before-page">
        <h2 className="text-xl font-semibold">Packing slip and instructions</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm">
          <li>Place every listed item in its original packaging with all original pieces included and no additional damage.</li>
          <li>Use a sturdy, sealed package that meets postal-service size, strength, and labeling standards.</li>
          <li>Put this packing slip inside, then attach the label flat over any old shipping label.</li>
          <li>Keep your drop-off receipt and tracking number until the account credit is complete.</li>
        </ol>
        <div className="border p-4 text-sm">
          {items.map((item) => (
            <div key={`${item.name}-${item.reason}`} className="flex justify-between gap-4 border-b py-2 last:border-0">
              <span>{item.name} × {item.quantity}<span className="block text-muted-foreground">{item.reason}</span></span>
            </div>
          ))}
          <p className="mt-3 flex justify-between font-semibold">
            <span>Pending account credit</span>
            <span>{formatCurrency(Number(order.returnRequest.refundSubtotal))}</span>
          </p>
        </div>
        <p className="text-xs text-muted-foreground">
          Returns are inspected before credit is issued. If the company or postal service sends the package back, shipping and handling for an additional attempt may be deducted from the return subtotal.
        </p>
      </section>
    </main>
  );
}
