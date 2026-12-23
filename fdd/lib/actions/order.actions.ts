'use server'
import { quoteCheckout, shippingSnapshot } from '../cart-shipping';
import { withPrismaRetry } from '@/db/prisma-retry';
import { requireAdmin } from '@/lib/auth-guard';
import { splitSpecifications } from '@/lib/product-specifications';
import { shipmentState } from '@/lib/shipment';
import { checkoutTax } from '../stripe-tax';
import { auth } from "@/auth";
import { convertToPlainObject, formatError} from "../utils";
import { isRedirectError } from "next/dist/client/components/redirect-error"
import { getMyCart } from "./cart.actions";
import { getUserById } from "./user.actions";
import { insertOrderSchema } from "../validators";
import { prisma } from "@/db/prisma";
import { CartItem, PaymentResult } from "@/types";
import { paypal } from "../paypal";
import { revalidatePath } from 'next/cache';
import { BITCOIN_TESTNET_ENABLED, PAGE_SIZE } from "../constants";
import { Prisma } from "../generated/prisma/client";
import { getStripeServer } from "../stripe-server";

import { calculatePointsDiscount, calculateRewardPoints } from "../rewards";
import { assertCouponIsUsable, calculateCouponDiscount, normalizeCouponCode, VIP_CODE } from "../coupons";
import { calculateAccountCreditDiscount, REFERRAL_CREDIT_DOLLARS, REFERRAL_REWARD_POINTS } from "../referrals";
import { cookies } from 'next/headers';
import { createNotification } from '@/lib/notifications';
import { z } from 'zod';
import { BITCOIN_TESTNET_METHOD, isBitcoinTestnetMethod } from '../bitcoin-testnet-method';
import { bitcoinInvoiceSchema, createBitcoinTestnetInvoice, getConfirmedTestnetSats } from '../bitcoin-testnet';

import { updateOrderToPaid } from '../record-order-payment';
import { claimUnshippedOrder } from '../claim-unshipped-order';

async function prepareOrder(pointsToRedeem: number, couponCode: string, expectedShipping: string) {
        const  session = await auth();
        const cart = await getMyCart();
        const userId = session?.user?.id;
        const user = userId ? await getUserById(userId) : null;
        const cookieStore = await cookies();
        const guest = user ? null : JSON.parse(cookieStore.get('guestCheckout')?.value || '{}');
        if(!cart || cart.items.length === 0){
            return {success:false,message:'Your cart is empty', redirectTo:'/cart'}
        }
        if(!(user?.address || guest?.address)){
            return {success:false,message:'No Shipping Address', redirectTo:'/shipping-address'}
        }
        const paymentMethod = user?.paymentMethod || guest?.paymentMethod;
        if(!paymentMethod){
            return {success:false,message:'No payment method', redirectTo:'/payment-method'}
        }
        const isBitcoin = isBitcoinTestnetMethod(paymentMethod);
        if (isBitcoin && !BITCOIN_TESTNET_ENABLED) {
            return { success: false, message: 'Bitcoin Testnet is unavailable', redirectTo: '/payment-method' };
        }

        await quoteCheckout(cart, (user?.address || guest.address).country);
        if (shippingSnapshot(cart.items) !== expectedShipping) {
            throw new Error('Shipping changed. Refresh checkout and review the delivery options.');
        }
        const costProducts = await prisma.product.findMany({
            where: { id: { in: cart.items.map((item) => item.productId) } },
            select: { id: true, name: true, originalPrice: true, adHidden: true },
        });
        if (costProducts.some(item => item.adHidden)) throw new Error("A product is no longer available. Please remove it from your cart.");
        const costByProduct = new Map(costProducts.map((product) => [product.id, product]));
        const underCostItems = (cart.items as CartItem[]).filter((item) =>
            Number(item.price) < Number(costByProduct.get(item.productId)?.originalPrice || 0));
        if (underCostItems.length > 0) {
            const costs = underCostItems.map((item) => {
                const product = costByProduct.get(item.productId);
                return `${product?.name || item.name}: $${Number(product?.originalPrice || 0).toFixed(2)}`;
            }).join('; ');
            throw new Error(`Does not cover supplier cost. Original prices: ${costs}`);
        }
        const supplierCost = (cart.items as CartItem[]).reduce((total, item) =>
            total + Number(costByProduct.get(item.productId)?.originalPrice || 0) * item.qty, 0);

        const normalizedCouponCode = isBitcoin ? '' : normalizeCouponCode(couponCode);
        const coupon = normalizedCouponCode
            ? await prisma.coupon.findUnique({ where: { code: normalizedCouponCode } })
            : null;
        const hasVerifiedPurchase = normalizedCouponCode === VIP_CODE && user
            ? await prisma.order.count({ where: { userId: user.id, isPaid: true, items: { some: {} } } }) > 0
            : true;
        if (normalizedCouponCode) assertCouponIsUsable(coupon, user?.newCustomerCouponEligible ?? true, new Date(), hasVerifiedPurchase);
        const couponDiscount = coupon
            ? calculateCouponDiscount(Number(cart.itemsPrice), coupon.percentOff)
            : 0;
        const totalAfterCoupon = Math.max(0, Number(cart.totalPrice) - couponDiscount);
        if (totalAfterCoupon < supplierCost) {
            const costs = costProducts.map((product) => `${product.name}: $${Number(product.originalPrice).toFixed(2)}`).join('; ');
            throw new Error(`Does not cover supplier cost. Required original cost: $${supplierCost.toFixed(2)}. ${costs}`);
        }
        const maximumDiscountAfterCoupon = Math.max(0, totalAfterCoupon - supplierCost);
        const accountCreditDiscount = Math.min(
            calculateAccountCreditDiscount(isBitcoin ? 0 : Number(user?.accountCredit || 0), totalAfterCoupon),
            maximumDiscountAfterCoupon,
        );
        const totalAfterAccountCredit = Math.max(0, totalAfterCoupon - accountCreditDiscount);
        const requestedPoints = isBitcoin ? 0 : Math.max(0, Math.floor(Number(pointsToRedeem) || 0));
        const pointsDiscount = calculatePointsDiscount(
            Math.min(requestedPoints, user?.rewardPoints || 0),
            Math.max(0, totalAfterAccountCredit - supplierCost)
        );
        const finalTotal = totalAfterAccountCredit - pointsDiscount;
        if (finalTotal < supplierCost) {
            throw new Error(`Does not cover supplier cost. Required original cost: $${supplierCost.toFixed(2)}`);
        }
        const draft = insertOrderSchema.parse({
            userId: user?.id || null,
            shippingAddress: user?.address || guest.address,
            paymentMethod: isBitcoin ? BITCOIN_TESTNET_METHOD : paymentMethod,
            itemsPrice: cart.itemsPrice,
            shippingPrice: cart.shippingPrice,
            taxPrice:cart.taxPrice,
            totalPrice: finalTotal.toFixed(2),
        });
        const tax = isBitcoin
            ? { taxPrice:'0.00', totalPrice:draft.totalPrice, calculationId:null }
            : await checkoutTax(draft.shippingAddress, cart.items as CartItem[], Number(cart.shippingPrice), finalTotal);
        const deliveries = cart.items.map(item => ({
            productId:item.productId, name:item.name, variation:item.variation ?? '', qty:item.qty,
            ...item.shipping!,
        }));
        const order = { ...draft, shippingAddress:{...draft.shippingAddress, deliveries}, taxPrice:tax.taxPrice, totalPrice:tax.totalPrice, stripeTaxCalculationId:tax.calculationId };
        return {order, cart, user, guest, coupon, couponDiscount, pointsDiscount, accountCreditDiscount, isBitcoin, cookieStore};
}

export async function getCheckoutQuote(points: number, code: string, expectedShipping: string) {
    try {
        const prepared = await prepareOrder(points, code, expectedShipping);
        if (!prepared.order) return {error:prepared.message};
        const {taxPrice,totalPrice} = prepared.order;
        return {taxPrice,totalPrice};
    } catch(error) {
        if (isRedirectError(error)) throw error;
        return {error:formatError(error)};
    }
}

export async function createOrder(pointsToRedeem: number, couponCode: string, expectedTotal: string, expectedShipping: string) {
    try {
        const prepared = await prepareOrder(pointsToRedeem,couponCode,expectedShipping);
        if (!prepared.order) return prepared;
        const {order, cart, user, guest, coupon, couponDiscount, pointsDiscount, accountCreditDiscount, isBitcoin, cookieStore} = prepared;
        if (order.totalPrice !== expectedTotal) throw new Error('Your total changed. Review the new amount and try again.');
        const bitcoinInvoice = isBitcoin ? await createBitcoinTestnetInvoice(order.totalPrice) : undefined;

        // create a transaction to create order and order itmes in database
        const insertedOrderId = await prisma.$transaction(async(tx) =>{
            if (coupon && user) {
                const currentUser = await tx.user.findUnique({
                    where: { id: user.id },
                    select: { newCustomerCouponEligible: true },
                });
                const currentCoupon = await tx.coupon.findUnique({ where: { id: coupon.id } });
                assertCouponIsUsable(currentCoupon, Boolean(currentUser?.newCustomerCouponEligible));
            }
            if (pointsDiscount > 0 && user) {
                const redeemed = await tx.user.updateMany({
                    where: { id: user.id, rewardPoints: { gte: pointsDiscount } },
                    data: { rewardPoints: { decrement: pointsDiscount } },
                });
                if (redeemed.count !== 1) throw new Error('Your points balance changed. Please review the order and try again.');
            }
            if (accountCreditDiscount > 0 && user) {
                const credited = await tx.user.updateMany({
                    where: { id: user.id, accountCredit: { gte: accountCreditDiscount } },
                    data: { accountCredit: { decrement: accountCreditDiscount } },
                });
                if (credited.count !== 1) throw new Error('Your account credit changed. Please review the order and try again.');
            }
            // Create order
            const insertedOrder = await tx.order.create({
                data: {
                    ...order,
                    ...(bitcoinInvoice && { paymentResult: bitcoinInvoice }),
                    pointsRedeemed: pointsDiscount,
                    pointsDiscount,
                    couponId: coupon?.id,
                    couponCode: coupon?.code,
                    couponPercentOff: coupon?.percentOff,
                    couponDiscount,
                    accountCreditDiscount,
                    guestEmail: user ? null : guest.email || null,
                    guestPhone: user ? null : guest.phone || null,
                    guestAccessToken: user ? null : crypto.randomUUID(),
                }
            })
            // Create order items from the cart items
            for (const item of cart.items as CartItem[]){
                await tx.orderItem.create({
                    data:{
                        productId:item.productId, name:item.name, slug:item.slug,
                        image:item.image, qty:item.qty, styleNumber:item.styleNumber,
                        color:item.color, variation:item.variation,
                        price: item.price,
                        orderId: insertedOrder.id
                    }
                })
            }
            // Snapshot the supplier cost split; this ledger never dispatches payments.
            await tx.$executeRaw`
              INSERT INTO "SupplierAllocation" ("orderId", channel, shop, amount)
              SELECT i."orderId", CASE WHEN p.specifications::jsonb ? 'eprolo' OR w."productId" IS NULL THEN 'api' ELSE 'woocommerce' END,
                     CASE WHEN p.specifications::jsonb ? 'eprolo' THEN 'EPROLO' ELSE COALESCE(w.shop, 'CJdropshipping') END,
                     SUM(i.qty * p."originalPrice")
              FROM "OrderItem" i JOIN "Product" p ON p.id = i."productId"
              LEFT JOIN "WooProduct" w ON w."productId" = p.id
              WHERE i."orderId" = ${insertedOrder.id}::uuid
              GROUP BY 1, 2, 3`;
            // Clear cart
            await tx.cart.update({
                where:{id:cart.id},
                data:{
                    items:[],
                    totalPrice: 0,
                    taxPrice: 0,
                    shippingPrice: 0,
                    itemsPrice: 0 
                },
            });
            return { id: insertedOrder.id, guestAccessToken: insertedOrder.guestAccessToken };
        });
        if(!insertedOrderId) throw new Error('Order not created')
            if (Number(order.totalPrice) === 0) {
                await updateOrderToPaid({
                    orderId: insertedOrderId.id,
                    paymentResult: {
                        id: `no-payment-${insertedOrderId.id}`,
                        status: 'COMPLETED',
                        email_address: user?.email || guest?.email || '',
                        pricePaid: '0.00',
                    },
                });
            }
            if (insertedOrderId.guestAccessToken) cookieStore.set('guestOrderToken', insertedOrderId.guestAccessToken, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 30 });
            return {
                success: true,
                message: 'Order created',
                redirectTo: `/order/${insertedOrderId.id}` 
            }
    }catch(error){
        if(isRedirectError(error)) throw error;
        return {
            success: false,
            message: formatError(error)
        };
    }
}

// Get Order by Id
export async function getOrderById(orderId: string){
    const data = await prisma.order.findFirst({
        where: {
            id: orderId, ...(await paymentAccess()),
        },
        include:{
            items:true,
            user:{select:{
                name:true,
                email:true
            }},
        },
    });
    return convertToPlainObject(data);
}

// Create new paypal order
async function paymentAccess() {
    const user = (await auth())?.user;
    if (user?.id) return user.role === 'admin' ? {} : { userId: user.id };
    const guestAccessToken = (await cookies()).get('guestOrderToken')?.value;
    if (!guestAccessToken) throw new Error('Order access required');
    return { guestAccessToken };
}

export async function createPayPalOrder(orderId: string){
    try{
        // Get order from database
        const order = await prisma.order.findFirst({
            where: { id: orderId, ...(await paymentAccess()), paymentMethod: { equals: 'PayPal', mode: 'insensitive' }, isPaid: false, delayRefundRequestedAt: null }
        });
        if (order){
            if (isBitcoinTestnetMethod(order.paymentMethod)) throw new Error('Use Bitcoin Testnet to pay this order');
            if (Number(order.totalPrice) <= 0) throw new Error('This order has no balance due and does not require PayPal');
            // Create paypal order
            if ((order.paymentResult as PaymentResult | null)?.status === 'CAPTURING') throw new Error('Payment confirmation in progress');
            const totalCents = Math.round(Number(order.totalPrice) * 100);
            const shippingCents = Math.round(Number(order.shippingPrice) * 100);
            const taxCents = Math.round(Number(order.taxPrice) * 100);
            const itemCents = totalCents - shippingCents - taxCents;
            if (itemCents < 0) throw new Error('Invalid order totals for PayPal');
            const paypalOrder = await paypal.createOrder(Number(order.totalPrice), order.id, {
                itemTotal: itemCents,
                shipping: shippingCents,
                taxTotal: taxCents,
            });
            // Update order with paypal order id
            const saved = await claimUnshippedOrder(order, {
                paymentResult: { id: paypalOrder.id, email_address: '', status: '', pricePaid: 0 },
            });
            if (!saved) throw new Error('Order status changed. Refresh and try again.');
            return {
                success: true,
                message: 'Item order created successfully',
                data: paypalOrder.id,
            }
        }else{
            throw new Error('order not found')
        }
    }catch(error){
        return {success:false, message: formatError(error)};
    }
}

// Approve paypal order and update order to paid 
export async function approvePayPalOrder(orderId: string, data: {orderID: string}){
    try{
        // Get order from database
        const order = await prisma.order.findFirst({
            where: { id: orderId, ...(await paymentAccess()), paymentMethod: { equals: 'PayPal', mode: 'insensitive' }, isPaid: false, delayRefundRequestedAt: null }
        });

        if(!order) throw new Error('Order not found');

        if (isBitcoinTestnetMethod(order.paymentMethod)) throw new Error('Use Bitcoin Testnet to pay this order');
        const stored = order.paymentResult as PaymentResult | null;
        if (!stored || stored.id !== data.orderID) throw new Error('Payment does not match this order');
        const claimed = await claimUnshippedOrder(order, { paymentResult: { ...stored, status: 'CAPTURING' } });
        if (!claimed) throw new Error('Order status changed. Refresh and try again.');
        const captureData = await paypal.capturePayment(data.orderID);
        const capturedAmount = Number(captureData?.purchase_units?.[0]?.payments?.captures?.[0]?.amount?.value);

        if(!captureData || captureData.id !== (order.paymentResult as PaymentResult)?.id || captureData.status !== 'COMPLETED' || capturedAmount !== Number(order.totalPrice)){
            throw new  Error('Error in PayPal payment');

        }

        // Update order to paid 
        await updateOrderToPaid({
            orderId, 
            paymentResult: {
                id: captureData.id,
                status: captureData.status,
                email_address: captureData.payer.email_address,
                pricePaid: captureData.purchase_units[0]?.payments?.captures[0]?.amount?.value,
            },
        });


        revalidatePath(`/order/${orderId}`);

        return{
            success: true,
            message: 'Your order has been paid',
        }

    }catch(error){
        return {success: false, message: formatError(error)}
    }
}

export async function verifyBitcoinTestnetPayment(orderId: string) {
    try {
        const session = await auth();
        const userId = session?.user?.id;
        const guestAccessToken = userId ? undefined : (await cookies()).get('guestOrderToken')?.value;
        if (!userId && !guestAccessToken) throw new Error('Order not found');
        const order = await prisma.order.findFirst({
            where: {
                id: z.string().uuid().parse(orderId),
                paymentMethod: BITCOIN_TESTNET_METHOD,
                ...(session?.user?.role === 'admin' ? {} : userId ? { userId } : { guestAccessToken }),
            },
            select: { id: true, isPaid: true, paymentResult: true },
        });
        if (!order) throw new Error('Order not found');
        if (order.isPaid) return { success: true, paid: true, message: 'Testnet payment confirmed' };
        const invoice = bitcoinInvoiceSchema.parse(order.paymentResult);
        const receivedSats = await getConfirmedTestnetSats(invoice.address);
        if (receivedSats < invoice.sats) {
            return { success: true, paid: false, message: `${receivedSats.toLocaleString('en-US')} of ${invoice.sats.toLocaleString('en-US')} sats confirmed. Wait for a block confirmation and check again.` };
        }
        await prisma.order.updateMany({
            where: { id: order.id, paymentMethod: BITCOIN_TESTNET_METHOD, isPaid: false },
            data: { isPaid: true, paymentResult: { ...invoice, receivedSats, confirmedAt: new Date().toISOString() } },
        });
        revalidatePath(`/order/${order.id}`);
        revalidatePath('/admin/orders');
        revalidatePath('/user/orders');
        return { success: true, paid: true, message: 'Testnet payment confirmed' };
    } catch (error) {
        return { success: false, paid: false, message: formatError(error) };
    }
}

export async function completeZeroTotalOrder(orderId: string) {
    try {
        const session = await auth();
        const guestOrderToken = (await cookies()).get('guestOrderToken')?.value;
        const ownershipFilter: Prisma.OrderWhereInput = session?.user?.role === 'admin'
            ? {}
            : {
                OR: [
                    ...(session?.user?.id ? [{ userId: session.user.id }] : []),
                    ...(guestOrderToken ? [{ guestAccessToken: guestOrderToken }] : []),
                ],
            };
        const order = await prisma.order.findFirst({
            where: {
                id: orderId,
                ...ownershipFilter,
            },
            select: { id: true, totalPrice: true, isPaid: true, guestEmail: true, user: { select: { email: true } } },
        });
        if (!order) throw new Error('Order not found');
        if (Number(order.totalPrice) !== 0) throw new Error('This order still has a balance due');
        if (!order.isPaid) {
            await updateOrderToPaid({
                orderId,
                paymentResult: {
                    id: `no-payment-${orderId}`,
                    status: 'COMPLETED',
                    email_address: order.user?.email || order.guestEmail || '',
                    pricePaid: '0.00',
                },
            });
        }
        revalidatePath(`/order/${orderId}`);
        return { success: true, message: 'Order completed with no payment required' };
    } catch (error) {
        return { success: false, message: formatError(error) };
    }
}

// Get all orders
const ADMIN_ORDERS_PAGE_SIZE = 18;

export async function getAllOrders({
  limit = ADMIN_ORDERS_PAGE_SIZE,
  page,
  query,
}: {
  limit?: number;
  page: number;
  query: string;
}) {
  if ((await auth())?.user?.role !== 'admin') throw new Error('Administrator access required');
  const queryFilter: Prisma.OrderWhereInput =
    query && query !== 'all'
      ? {
          user: {
            name: {
              contains: query,
              mode: 'insensitive',
            } as Prisma.StringFilter,
          },
        }
      : {};

  const dataCount = await prisma.order.count({ where: queryFilter });
  const totalPages = Math.max(1, Math.ceil(dataCount / limit));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const data = await prisma.order.findMany({
    where: {
      ...queryFilter,
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit,
    skip: (currentPage - 1) * limit,
    include: { user: { select: { name: true } }, feedback: { select: { id: true } } },
  });

  return {
    data,
    totalPages,
    currentPage,
  };
}

// Delete an order
export async function deleteOrder(id: string) {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== 'admin') throw new Error('Administrator access required');
    await prisma.order.delete({ where: { id } });

    revalidatePath('/admin/orders');

    return {
      success: true,
      message: 'Order deleted successfully',
    };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}

export async function deleteOrdersOnPage(ids: string[]) {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== 'admin') throw new Error('Administrator access required');
    const orderIds = z.array(z.string().uuid()).min(1).max(ADMIN_ORDERS_PAGE_SIZE).parse(ids);
    const { count } = await prisma.order.deleteMany({ where: { id: { in: orderIds } } });
    revalidatePath('/admin/orders');
    revalidatePath('/user/orders');
    revalidatePath('/order/[id]', 'page');
    return {
      success: true,
      message: count ? `Deleted ${count} ${count === 1 ? 'order' : 'orders'}` : 'These orders were already removed',
    };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}

// Update  order to paid COD
export async function updateOrderToPaidCOD(orderId: string){
    try{
        const session = await auth();
        if (!session?.user?.id || session.user.role !== 'admin') throw new Error('Administrator access required');
        await updateOrderToPaid({orderId});
        revalidatePath(`/order/${orderId}`);
        return {success: true, message: 'Order marked as paid'};
    }catch(error){
        return {success: false, message: formatError(error)}
    }
}

// Verify a Stripe payment with Stripe before marking its order as paid.
export async function updateOrderToPaidStripe(
    orderId: string,
    paymentIntentId: string
){
    try {
        const access = await paymentAccess();
        const order = await withPrismaRetry(() => prisma.order.findFirst({
            where: { id: orderId, ...access, delayRefundRequestedAt: null },
        }));

        if (!order) throw new Error('Order not found');
        if (order.isPaid) {
            await updateOrderToPaid({ orderId });
            return { success: true, message: 'Order is already paid' };
        }
        if (order.paymentMethod.toLowerCase() !== 'stripe') {
            throw new Error('This is not a Stripe order');
        }

        const stripe = getStripeServer();
        const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
        const expectedAmount = Math.round(Number(order.totalPrice) * 100);

        if (
            paymentIntent.status !== 'succeeded' ||
            paymentIntent.metadata.orderId !== order.id ||
            paymentIntent.amount_received !== expectedAmount
        ) {
            throw new Error('Stripe payment could not be verified');
        }

        await updateOrderToPaid({
            orderId,
            paymentResult: {
                id: paymentIntent.id,
                status: paymentIntent.status,
                email_address: paymentIntent.receipt_email ?? '',
                pricePaid: (paymentIntent.amount_received / 100).toFixed(2),
            },
        });

        return { success: true, message: 'Your order has been paid' };
    } catch (error) {
        return { success: false, message: formatError(error) };
    }
}

// Create the Stripe intent only after the customer explicitly starts payment.
export async function createStripePaymentIntent(orderId: string) {
    try {
        const order = await prisma.order.findFirst({
            where: { id: orderId, ...(await paymentAccess()), delayRefundRequestedAt: null },
        });

        if (!order) throw new Error('Order not found');
        const storedPayment = order.paymentResult as { id?: unknown } | null;
        const storedPaymentIntentId =
            typeof storedPayment?.id === 'string' && storedPayment.id.startsWith('pi_')
                ? storedPayment.id
                : null;

        if (order.isPaid) {
            return {
                success: true,
                message: 'Order is already paid',
                isPaid: true,
                paymentIntentId: storedPaymentIntentId,
            };
        }
        if (order.paymentMethod.toLowerCase() !== 'stripe') {
            throw new Error('This is not a Stripe order');
        }

        const stripe = getStripeServer();
        const paymentIntent = storedPaymentIntentId
            ? await stripe.paymentIntents.retrieve(storedPaymentIntentId)
            : await stripe.paymentIntents.create(
                {
                    amount: Math.round(Number(order.totalPrice) * 100),
                    currency: 'usd',
                    metadata: { orderId: order.id },
                    ...(order.stripeTaxCalculationId && {
                        hooks: { inputs: { tax: { calculation: order.stripeTaxCalculationId } } },
                    }),
                },
                { idempotencyKey: `order-${order.id}` }
            );

        if (paymentIntent.status === 'succeeded') {
            const result = await updateOrderToPaidStripe(order.id, paymentIntent.id);
            if (result.success) revalidatePath(`/order/${order.id}`);
            return {
                ...result,
                isPaid: result.success,
                paymentIntentId: paymentIntent.id,
            };
        }

        if (!storedPaymentIntentId) {
            await prisma.order.update({
                where: { id: order.id, delayRefundRequestedAt: null, isPaid: false },
                data: {
                    paymentResult: {
                        id: paymentIntent.id,
                        status: paymentIntent.status,
                        email_address: '',
                        pricePaid: '0.00',
                    },
                },
            });
        }

        if (!paymentIntent.client_secret) {
            throw new Error('Stripe did not return a client secret');
        }

        return {
            success: true,
            message: 'Stripe payment started',
            clientSecret: paymentIntent.client_secret,
            isPaid: false,
        };
    } catch (error) {
        return { success: false, message: formatError(error) };
    }
}

// update COD order to delivered
export async function deliverOrder(orderId: string){
    try{
        if ((await auth())?.user?.role !== 'admin') throw new Error('Admin access required');
        const order = await prisma.order.findFirst({
            where: {
                id: orderId
            },
        });
        if(!order) throw new Error('order not found');
        if (isBitcoinTestnetMethod(order.paymentMethod)) throw new Error('Bitcoin Testnet orders cannot be fulfilled');
        if(!order.isPaid) throw new Error('Order is not paid');
        if(order.isDelivered) return { success: true, message: 'Order is already marked as delivered' };
        if (!order.shipmentTracking) throw new Error('Post tracking before delivery');
        await prisma.order.update({
            where: {id: orderId, shipmentTracking: order.shipmentTracking, delayRefundRequestedAt: null},
            data: {isDelivered:true,
                deliveredAt: new Date()
            },
        });
        if (order.userId) {
            await createNotification({
                userId: order.userId,
                type: 'delivery',
                title: 'Order delivered',
                message: `Order ${order.id.slice(0, 8)} has been marked as delivered.`,
                link: `/order/${order.id}`,
            });
        }
        revalidatePath(`/order/${orderId}`);
        return{
            success: true,
            message: 'Order marked as delivered'
        }
    }catch(error){
        return {success:false, message: formatError(error)}
    }
}





    // Get user's orders
    export async function getMyOrders({
        limit = PAGE_SIZE,
        page 
    }:{
        limit?: number;
        page: number;
    }) {
        const session = await auth();
        if(!session) throw new Error('User is not authorized');

        const now = new Date();
        const eligibleOrders = await prisma.order.findMany({
            where: {
                userId: session.user.id,
                isPaid: true,
                deliveredAt: { lte: new Date(now.getTime() - 30 * 86_400_000) },
                rewardPointsAwardedAt: null,
                returnRequest: null,
            },
            select: { id: true, itemsPrice: true },
        });
        if (eligibleOrders.length > 0) {
            await prisma.$transaction(async (tx) => {
                let claimedPoints = 0;
                for (const order of eligibleOrders) {
                    const claimed = await tx.order.updateMany({
                        where: { id: order.id, rewardPointsAwardedAt: null },
                        data: { rewardPointsAwardedAt: now },
                    });
                    if (claimed.count === 1) {
                        claimedPoints += calculateRewardPoints(Number(order.itemsPrice));
                    }
                }
                if (claimedPoints > 0) {
                    await tx.user.update({
                        where: { id: session.user.id },
                        data: {
                            rewardPoints: { increment: claimedPoints },
                            newCustomerCouponEligible: false,
                        },
                    });
                }
            });
        }

        const data = await prisma.order.findMany({
            where: {userId: session?.user?.id}, // was session?.user?.id!
            orderBy: {createdAt: 'desc'},
            take: limit,
            skip: (page -1) * limit,
            include: { returnRequest: { select: { status: true } } },
        });
        const dataCount = await prisma.order.count({
            where: {userId:session?.user?.id}
        });
        const rewards = await prisma.user.findUnique({
            where: { id: session.user.id },
            select: { rewardPoints: true },
        });

        return {
            data: data.map((order) => ({
                ...order,
                canRequestReturn: Boolean(
                    order.isDelivered
                    && order.deliveredAt
                    && order.deliveredAt.getTime() + 30 * 86_400_000 > now.getTime()
                    && !order.returnDeclinedAt
                    && !order.returnRequest
                ),
            })),
            pointsBalance: rewards?.rewardPoints ?? 0,
            totalPages: Math.ceil(dataCount / limit),
        }
    }

    export type FinancialHistoryEntry = {
        id: string;
        orderId: string | null;
        occurredAt: Date;
        description: string;
        category: 'ORDER' | 'PAYMENT' | 'ACCOUNT_CREDIT' | 'POINTS' | 'REFUND';
        status: string;
        moneyAmount: number | null;
        pointsAmount: number | null;
    };

    // Build one chronological history from every persisted customer balance event.
    export async function getMyFinancialHistory({ page }: { page: number }) {
        const session = await auth();
        if (!session?.user?.id) throw new Error('User is not authorized');

        const userId = session.user.id;
        const [user, orders, referralRewards] = await Promise.all([
            prisma.user.findUnique({
                where: { id: userId },
                select: {
                    createdAt: true,
                    referredById: true,
                    rewardPoints: true,
                    accountCredit: true,
                },
            }),
            prisma.order.findMany({
                where: { userId },
                include: { returnRequest: true },
            }),
            prisma.user.findMany({
                where: {
                    referredById: userId,
                    referralRewardAwardedAt: { not: null },
                },
                select: {
                    id: true,
                    referralRewardAwardedAt: true,
                    referralQualifiedOrderId: true,
                },
            }),
        ]);
        if (!user) throw new Error('User not found');

        const entries: FinancialHistoryEntry[] = [];
        for (const order of orders) {
            const shipment = shipmentState(order);
            entries.push({
                id: `order-${order.id}`,
                orderId: order.id,
                occurredAt: order.createdAt,
                description: order.isPaid ? `Payment by ${order.paymentMethod}` : 'Order placed',
                category: order.isPaid ? 'PAYMENT' : 'ORDER',
                status: isBitcoinTestnetMethod(order.paymentMethod)
                    ? (order.isPaid ? 'Testnet payment confirmed' : 'Payment pending')
                    : shipment.overdue ? 'Order complete · View delay options'
                    : order.shipmentTracking ? `${shipment.status} · ${order.shipmentTracking}` : shipment.status,
                moneyAmount: order.isPaid ? -Number(order.totalPrice) : null,
                pointsAmount: null,
            });
            if (order.delayRefundedAt) {
                entries.push({
                    id: `delay-refund-${order.id}`, orderId: order.id,
                    occurredAt: order.delayRefundedAt, description: 'Order cancellation',
                    category: 'REFUND', status: shipment.status, moneyAmount: order.isPaid ? Number(order.totalPrice) : null,
                    pointsAmount: null,
                });
            }
            if (order.pointsRedeemed > 0) {
                entries.push({
                    id: `points-spent-${order.id}`,
                    orderId: order.id,
                    occurredAt: order.createdAt,
                    description: 'Discount points redeemed',
                    category: 'POINTS',
                    status: 'Completed',
                    moneyAmount: -Number(order.pointsDiscount),
                    pointsAmount: -order.pointsRedeemed,
                });
            }
            if (Number(order.accountCreditDiscount) > 0) {
                entries.push({
                    id: `credit-spent-${order.id}`,
                    orderId: order.id,
                    occurredAt: order.createdAt,
                    description: 'Account credit spent',
                    category: 'ACCOUNT_CREDIT',
                    status: 'Completed',
                    moneyAmount: -Number(order.accountCreditDiscount),
                    pointsAmount: null,
                });
            }
            if (order.rewardPointsAwardedAt) {
                const returned = order.returnRequest?.status === 'CREDITED'
                    ? Number(order.returnRequest.refundSubtotal)
                    : 0;
                const points = calculateRewardPoints(Math.max(0, Number(order.itemsPrice) - returned));
                if (points > 0) entries.push({
                    id: `points-earned-${order.id}`,
                    orderId: order.id,
                    occurredAt: order.rewardPointsAwardedAt,
                    description: 'Purchase reward points earned',
                    category: 'POINTS',
                    status: 'Completed',
                    moneyAmount: null,
                    pointsAmount: points,
                });
            }
            if (order.returnRequest?.status === 'CREDITED') {
                entries.push({
                    id: `return-credit-${order.returnRequest.id}`,
                    orderId: order.id,
                    occurredAt: order.returnRequest.updatedAt,
                    description: 'Return credited to account',
                    category: 'REFUND',
                    status: 'Credited',
                    moneyAmount: Number(order.returnRequest.refundSubtotal) - Number(order.returnRequest.shippingDeduction),
                    pointsAmount: null,
                });
            }
        }

        if (user.referredById) {
            entries.push(
                {
                    id: `referral-welcome-credit-${userId}`,
                    orderId: null,
                    occurredAt: user.createdAt,
                    description: 'Referral welcome account credit',
                    category: 'ACCOUNT_CREDIT',
                    status: 'Completed',
                    moneyAmount: REFERRAL_CREDIT_DOLLARS,
                    pointsAmount: null,
                },
                {
                    id: `referral-welcome-points-${userId}`,
                    orderId: null,
                    occurredAt: user.createdAt,
                    description: 'Referral welcome points',
                    category: 'POINTS',
                    status: 'Completed',
                    moneyAmount: null,
                    pointsAmount: REFERRAL_REWARD_POINTS,
                }
            );
        }
        for (const referral of referralRewards) {
            const occurredAt = referral.referralRewardAwardedAt!;
            entries.push(
                {
                    id: `referral-credit-${referral.id}`,
                    orderId: referral.referralQualifiedOrderId,
                    occurredAt,
                    description: 'Referral reward account credit',
                    category: 'ACCOUNT_CREDIT',
                    status: 'Completed',
                    moneyAmount: REFERRAL_CREDIT_DOLLARS,
                    pointsAmount: null,
                },
                {
                    id: `referral-points-${referral.id}`,
                    orderId: referral.referralQualifiedOrderId,
                    occurredAt,
                    description: 'Referral reward points',
                    category: 'POINTS',
                    status: 'Completed',
                    moneyAmount: null,
                    pointsAmount: REFERRAL_REWARD_POINTS,
                }
            );
        }

        entries.sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());
        const totalPages = Math.max(1, Math.ceil(entries.length / 10));
        const currentPage = Math.min(Math.max(1, page), totalPages);
        return {
            data: entries.slice((currentPage - 1) * 10, currentPage * 10),
            page: currentPage,
            totalPages,
            totalEntries: entries.length,
            pointsBalance: user.rewardPoints,
            accountCreditBalance: Number(user.accountCredit),
        };
    }
    type SalesDataType = {
        month: string;
        totalSales: number;
    }[];

// Get sales data adn order summary
export async function getOrderSummary(){
    const salesOrders = { paymentMethod: { not: BITCOIN_TESTNET_METHOD } };
    // Get counts  for each resource
    const ordersCount = await prisma.order.count({ where: salesOrders });
    const productsCount = await prisma.product.count();
    const usersCount = await prisma.user.count();

    // Calculate total sales
    const totalSales = await prisma.order.aggregate({
        where: salesOrders,
        _sum: {
            totalPrice: true
        }
    });
    // Get monthly sales
    const salesDataRaw = await prisma.$queryRaw<Array<{month: string; totalSales: Prisma.Decimal}>>`
        SELECT 
            to_char("createdAt", 'MM/YY') AS "month",
            sum("totalPrice") as "totalSales"
        FROM "Order"
        WHERE "paymentMethod" <> ${BITCOIN_TESTNET_METHOD}
        GROUP BY to_char("createdAt",'MM/YY')
    `;

    const salesData: SalesDataType = salesDataRaw.map((entry) =>({
        month: entry.month,
        totalSales: Number(entry.totalSales),
    }))
    //Get latest sales
    const latestSales = await prisma.order.findMany({
        where: salesOrders,
        orderBy: {createdAt: 'desc'},
        include: {
            user: {select: {name:true}}
        },
        take: 6
    });

    return {
        ordersCount,
        productsCount,
        usersCount,
        totalSales: totalSales._sum.totalPrice || 0,
        salesData,
        latestSales
    };
}

// Get all products
export async function getAllProducts({
  query,
  limit = PAGE_SIZE,
  page,
  category,
  price,
  rating,
  sort,
}: {
  query: string;
  limit?: number;
  page: number;
  category?: string;
  price?: string;
  rating?: string;
  sort?: string;
}) {
  await requireAdmin();
  // Query filter
  const queryFilter: Prisma.ProductWhereInput =
    query && query !== 'all'
      ? {
          name: {
            contains: query,
            mode: 'insensitive',
          } as Prisma.StringFilter,
        }
      : {};

  // Category filter
  const categoryFilter = category && category !== 'all' ? { category } : {};

  // Price filter
  const priceFilter: Prisma.ProductWhereInput =
    price && price !== 'all'
      ? {
          price: {
            gte: Number(price.split('-')[0]),
            lte: Number(price.split('-')[1]),
          },
        }
      : {};

  // Rating filter
  const ratingFilter =
    rating && rating !== 'all'
      ? {
          rating: {
            gte: Number(rating),
          },
        }
      : {};

  const data = await prisma.product.findMany({
    omit: { specifications: false },
    where: {
      ...queryFilter,
      ...categoryFilter,
      ...priceFilter,
      ...ratingFilter,
    },
    orderBy:
      sort === 'lowest'
        ? { price: 'asc' }
        : sort === 'highest'
        ? { price: 'desc' }
        : sort === 'rating'
        ? { rating: 'desc' }
        : { createdAt: 'desc' },
    skip: (page - 1) * limit,
    take: limit,
  });

  const dataCount = await prisma.product.count({
    where: {
      ...queryFilter,
      ...categoryFilter,
      ...priceFilter,
      ...ratingFilter,
    },
  });

  return {
    data: data.map(({ specifications, ...product }) => ({
      ...product, cjId: splitSpecifications(specifications).cjId,
    })),
    totalPages: Math.ceil(dataCount / limit),
  };
}

// Delete a product
export async function deleteProduct(id: string) {
  try {
    const productExists = await prisma.product.findFirst({
      where: { id },
    });

    if (!productExists) throw new Error('Product not found');

    await prisma.product.delete({ where: { id } });

    revalidatePath('/admin/products');

    return {
      success: true,
      message: 'Product deleted successfully',
    };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}

// // Create a product
// export async function createProduct(data: z.infer<typeof insertProductSchema>) {
//   try {
//     const product = insertProductSchema.parse(data);
//     await prisma.product.create({ data: product });

//     revalidatePath('/admin/products');

//     return {
//       success: true,
//       message: 'Product created successfully',
//     };
//   } catch (error) {
//     return { success: false, message: formatError(error) };
//   }
// }

// // Update a product
// export async function updateProduct(data: z.infer<typeof updateProductSchema>) {
//   try {
//     const product = updateProductSchema.parse(data);
//     const productExists = await prisma.product.findFirst({
//       where: { id: product.id },
//     });

//     if (!productExists) throw new Error('Product not found');

//     await prisma.product.update({
//       where: { id: product.id },
//       data: product,
//     });

//     revalidatePath('/admin/products');

//     return {
//       success: true,
//       message: 'Product updated successfully',
//     };
//   } catch (error) {
//     return { success: false, message: formatError(error) };
//   }
// }

// Get all categories
export async function getAllCategories() {
  const data = await prisma.product.groupBy({
    by: ['category'],
    _count: true,
  });

  return data;
}

// Get featured products
export async function getFeaturedProducts() {
  const data = await prisma.product.findMany({
    where: { isFeatured: true },
    orderBy: { createdAt: 'desc' },
    take: 4,
  });

  return convertToPlainObject(data);
}
