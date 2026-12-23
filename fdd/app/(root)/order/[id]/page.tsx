import Shipment from "./shipment";
import CancelOrder from './cancel-order';
import { shipmentState } from '@/lib/shipment';
import { auth } from "@/auth";
import { prisma } from "@/db/prisma";
import { convertToPlainObject } from "@/lib/utils";
import type { Order } from "@/types";
import { notFound } from "next/navigation";
import OrderDetailsTable from "./order-details-table";
import { cookies } from 'next/headers';
import { bitcoinInvoiceSchema } from '@/lib/bitcoin-testnet';
import { isBitcoinTestnetMethod } from '@/lib/bitcoin-testnet-method';
import { productSupplier } from '@/lib/product-supplier';
const OrderPage = async ({
    params,
    searchParams,
}: PageProps<"/order/[id]"> & { searchParams: Promise<{ startReturn?: string }> }) => {
    const { id } = await params;
    const { startReturn } = await searchParams;
    const session = await auth();
    const userId = session?.user?.id;
    const isAdmin = session?.user?.role === 'admin';

    const guestAccessToken = userId ? null : (await cookies()).get('guestOrderToken')?.value;
    if (!userId && !guestAccessToken) notFound();

    const order = await prisma.order.findFirst({
  where: {
    id,
    ...(session?.user?.role !== "admin" && (userId ? { userId } : { guestAccessToken })),
  },
  include: {
    items: {
      include: {
        product: {
          select: {
            brand: true,
            specifications: true,
          },
        },
      },
    },
    returnRequest: true,
    feedback: { select: { id: true } },
  },
});

    if (!order) notFound();
    const allocations = isAdmin ? await prisma.$queryRaw<{shop:string; amount:string}[]>`SELECT shop, amount::text FROM "SupplierAllocation" WHERE "orderId" = ${id}::uuid ORDER BY channel DESC, shop` : [];
    const wooShops = isAdmin ? await prisma.$queryRaw<{ productId: string; shop: string }[]>`
      SELECT i."productId", w.shop
      FROM "OrderItem" i
      JOIN "WooProduct" w ON w."productId" = i."productId"
      WHERE i."orderId" = ${id}::uuid
    ` : [];
    const wooShopByProduct = new Map(wooShops.map(({ productId, shop }) => [productId, shop]));
    const automatic = (order.paymentResult as { automaticCancellation?: boolean } | null)?.automaticCancellation;
    if (order.delayRefundRequestedAt && automatic) return (
      <section className="space-y-4 py-8">
        <h1 className="text-2xl font-bold">{shipmentState(order).status}</h1>
        <p>Order {order.id} will not ship.</p>
        {!order.delayRefundedAt && <CancelOrder id={order.id} retry />}
      </section>
    );
    const bitcoinInvoice = isBitcoinTestnetMethod(order.paymentMethod)
        ? bitcoinInvoiceSchema.safeParse(order.paymentResult).data
        : undefined;

    const serializableOrder: Order = convertToPlainObject({
        ...order,
        itemsPrice: order.itemsPrice.toString(),
        shippingPrice: order.shippingPrice.toString(),
        taxPrice: order.taxPrice.toString(),
        totalPrice: order.totalPrice.toString(),
        pointsDiscount: order.pointsDiscount.toString(),
        couponDiscount: order.couponDiscount.toString(),
        accountCreditDiscount: order.accountCreditDiscount.toString(),
        items: order.items.map(({ product, ...item }) => ({
            ...item,
            ...(isAdmin ? {
              supplier: productSupplier({
                ...product,
                wooProduct: wooShopByProduct.has(item.productId)
                  ? { shop: wooShopByProduct.get(item.productId)! }
                  : null,
              }),
            } : {}),
            price: item.price.toString(),
        })),
        returnRequest: order.returnRequest
          ? {
              ...order.returnRequest,
              refundSubtotal: order.returnRequest.refundSubtotal.toString(),
              shippingDeduction: order.returnRequest.shippingDeduction.toString(),
            }
          : null,
    });
    return (
        <>
        {allocations.length > 0 && <section><h2>Supplier payouts · simulation only</h2><p>{order.isPaid ? "Simulated split — no funds sent" : "Pending customer payment — no funds sent"}</p><ul>{allocations.map((row, index) => <li key={index}>{row.shop}: ${row.amount}</li>)}</ul></section>}
        {order.isPaid && !isBitcoinTestnetMethod(order.paymentMethod) && (
            <Shipment order={order} admin={session?.user?.role === 'admin'} />
        )}
        {!order.isDelivered && !order.shipmentTracking && !order.delayRefundRequestedAt && !isBitcoinTestnetMethod(order.paymentMethod) &&
            <CancelOrder id={order.id} retry={false} />}
        <OrderDetailsTable
            order={serializableOrder}
            paypalClientId={process.env.PAYPAL_CLIENT_ID || "sb"}
            isAdmin={isAdmin}
            startReturn={startReturn === '1'}
            hasFeedback={Boolean(order.feedback)}
            bitcoinInvoice={bitcoinInvoice}
        />
        </>
    );
};

export default OrderPage;
