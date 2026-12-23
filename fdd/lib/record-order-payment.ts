import { prisma } from '@/db/prisma';
import type { Prisma } from './generated/prisma/client';
import type { PaymentResult, ShippingAddress } from '@/types';
import { REFERRAL_CREDIT_DOLLARS, REFERRAL_REWARD_POINTS } from './referrals';
import { isBitcoinTestnetMethod } from './bitcoin-testnet-method';
import { sendPurchaseReceipt } from '@/email';
import { createNotification } from './notifications';
type ReferralTransaction = {
    user: {
        findUnique(args: {
            where: { id: string };
            select: { referredById: true };
        }): Promise<{ referredById: string | null } | null>;
        updateMany(args: Prisma.UserUpdateManyArgs): Promise<{ count: number }>;
        update(args: Prisma.UserUpdateArgs): Promise<unknown>;
    };
};

async function awardPendingReferralReward(
    tx: ReferralTransaction,
    order: { id: string; userId: string; itemCount: number }
) {
    if (order.itemCount === 0) return;

    const referredCustomer = await tx.user.findUnique({
        where: { id: order.userId },
        select: { referredById: true },
    });
    if (!referredCustomer?.referredById) return;

    const qualified = await tx.user.updateMany({
        where: { id: order.userId, referralRewardAwardedAt: null },
        data: {
            referralRewardAwardedAt: new Date(),
            referralQualifiedOrderId: order.id,
        },
    });
    if (qualified.count !== 1) return;

    await tx.user.update({
        where: { id: referredCustomer.referredById },
        data: {
            accountCredit: { increment: REFERRAL_CREDIT_DOLLARS },
            rewardPoints: { increment: REFERRAL_REWARD_POINTS },
        },
    });
}

// Update ordaer to paid
export async function updateOrderToPaid({
    orderId,
    paymentResult
}:{
    orderId: string;
    paymentResult?: PaymentResult
}){
    // Get order from database
        const order = await prisma.order.findFirst({
            where:{
                id:orderId
            },
            include: {
                items: true
            }
        });

        if (order?.delayRefundRequestedAt) throw new Error('Order canceled');
        if(!order) throw new Error('Order not found');
        if (isBitcoinTestnetMethod(order.paymentMethod)) throw new Error('Bitcoin Testnet orders require on-chain verification');

        // Stripe can deliver the same event more than once, and the payment
        // success page may mark the order paid before the webhook arrives.
        // Treat an already-paid order as a successful no-op so the webhook is
        // idempotent and Stripe does not keep retrying it.
        if(order.isPaid && order.userId) {
            await prisma.$transaction((tx) => awardPendingReferralReward(tx, {
                id: order.id,
                userId: order.userId!,
                itemCount: order.items.length,
            }));
            return;
        }

        // Transaction to update order, stock, and one-time referral rewards.
        const paymentRecorded = await prisma.$transaction(async (tx) => {
            const paid = await tx.order.updateMany({
                where: { id: orderId, isPaid: false, delayRefundRequestedAt: null },
                data: { isPaid: true, createdAt: new Date(), paymentResult },
            });
            if (paid.count !== 1) return false;

            // Iterate over products and update stock
            for (const item of order.items){
                await tx.product.update({
                    where: {id: item.productId},
                    data: {stock: {increment: -item.qty}},
                });
            }
            if (order.items.length > 0 && order.userId) {
                await tx.user.update({
                    where: { id: order.userId },
                    data: { newCustomerCouponEligible: false },
                });
                await awardPendingReferralReward(tx, {
                    id: order.id,
                    userId: order.userId,
                    itemCount: order.items.length,
                });
            }
            return true;
        }) ;
        if (!paymentRecorded) return;
        if (order.userId) {
            await createNotification({
                userId: order.userId,
                type: 'order',
                title: 'Payment confirmed',
                message: `Payment for order ${order.id.slice(0, 8)} was confirmed.`,
                link: `/order/${order.id}`,
            });
        }
        //  Get updated order after transaction
        const updatedOrder = await prisma.order.findFirst({
            where: { id: orderId },
            include: {
                items: true,
                user: {select: {name : true, email: true}},
            },
        });
        if(!updatedOrder) throw new Error('Order not found');

        await sendPurchaseReceipt({
            order:{
                ...updatedOrder,
                paidAt: new Date(),
                orderitems: updatedOrder.items,
                shippingAddress: updatedOrder.shippingAddress as ShippingAddress,
                paymentResult: updatedOrder.paymentResult as PaymentResult, 
            },
        });

    }
