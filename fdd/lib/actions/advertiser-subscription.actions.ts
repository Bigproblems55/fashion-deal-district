'use server';

import { getStripeServer } from '../stripe-server';
import { settleAdvertiserCheckout } from '@/lib/stripe-advertiser';
import { auth } from '@/auth';
import { prisma } from '@/db/prisma';
import { paypal } from '@/lib/paypal';
import { SERVER_URL } from '@/lib/constants';
import { formatError } from '@/lib/utils';
import {
  isSubscriptionSelection,
  subscriptionEndDate,
  subscriptionPrices,
  type SubscriptionDuration,
  type SubscriptionTier,
} from '@/lib/advertiser-subscriptions';

async function requireAdvertiser() {
  const session = await auth();
  if (!session?.user?.id) throw new Error('Please sign in with an advertiser account');
  if (session.user.role !== 'useradvertiser' && session.user.role !== 'admin') throw new Error('An advertiser account is required');
  return { userId: session.user.id, email: session.user.email };
}

function selection(tier: string, duration: string) {
  if (!isSubscriptionSelection(tier, duration)) throw new Error('Invalid subscription selection');
  return { tier: tier as SubscriptionTier, duration: duration as SubscriptionDuration };
}

async function activateSubscription(id: string, providerPaymentId: string) {
  const subscription = await prisma.advertiserSubscription.findUnique({ where: { id } });
  if (!subscription) throw new Error('Subscription not found');
  if (subscription.status === 'active') return subscription;
  const startedAt = new Date();
  return prisma.advertiserSubscription.update({
    where: { id },
    data: {
      status: 'active',
      providerPaymentId,
      startsAt: startedAt,
      endsAt: subscriptionEndDate(startedAt, subscription.duration as SubscriptionDuration),
    },
  });
}

export async function createStripeSubscriptionCheckout(tierValue: string, durationValue: string) {
  try {
    const session = await requireAdvertiser();
    const { tier, duration } = selection(tierValue, durationValue);
    const stripe = getStripeServer();
    const amount = subscriptionPrices[tier][duration];
    const subscription = await prisma.advertiserSubscription.create({ data: { userId: session.userId, tier, duration, amount, provider: 'stripe' } });
    const checkout = await stripe.checkout.sessions.create({
      mode: 'payment',
      automatic_tax: { enabled: true },
      billing_address_collection: 'required',
      customer_email: session.email || undefined,
      line_items: [{ quantity: 1, price_data: { currency: 'usd', tax_behavior: 'exclusive', unit_amount: amount * 100, product_data: { tax_code: 'txcd_10701000', name: `${tier} advertising — ${duration.replaceAll('-', ' ')}` } } }],
      metadata: { advertiserSubscriptionId: subscription.id, userId: session.userId },
      payment_intent_data: { metadata: { advertiserSubscriptionId: subscription.id } },
      success_url: `${SERVER_URL}/advertiser/subscription/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${SERVER_URL}/advertise`,
    });
    await prisma.advertiserSubscription.update({ where: { id: subscription.id }, data: { providerPaymentId: checkout.id } });
    if (!checkout.url) throw new Error('Stripe did not return a checkout URL');
    return { success: true as const, url: checkout.url };
  } catch (error) {
    return { success: false as const, message: formatError(error) };
  }
}

export async function createPayPalAdvertiserSubscription(tierValue: string, durationValue: string) {
  try {
    const session = await requireAdvertiser();
    const { tier, duration } = selection(tierValue, durationValue);
    const amount = subscriptionPrices[tier][duration];
    const subscription = await prisma.advertiserSubscription.create({ data: { userId: session.userId, tier, duration, amount, provider: 'paypal' } });
    const order = await paypal.createOrder(amount);
    await prisma.advertiserSubscription.update({ where: { id: subscription.id }, data: { providerPaymentId: order.id } });
    return { success: true as const, orderId: order.id as string };
  } catch (error) {
    return { success: false as const, message: formatError(error) };
  }
}

export async function approvePayPalAdvertiserSubscription(orderId: string) {
  try {
    const session = await requireAdvertiser();
    const subscription = await prisma.advertiserSubscription.findFirst({ where: { userId: session.userId, provider: 'paypal', providerPaymentId: orderId, status: 'pending' } });
    if (!subscription) throw new Error('Subscription payment was not found');
    const capture = await paypal.capturePayment(orderId);
    const paid = Number(capture.purchase_units?.[0]?.payments?.captures?.[0]?.amount?.value);
    if (capture.status !== 'COMPLETED' || capture.id !== orderId || paid !== Number(subscription.amount)) throw new Error('PayPal payment could not be verified');
    await activateSubscription(subscription.id, orderId);
    return { success: true as const };
  } catch (error) {
    return { success: false as const, message: formatError(error) };
  }
}

export async function activateStripeAdvertiserSubscription(checkoutId: string) {
  const session = await requireAdvertiser();
  const stripe = getStripeServer();
  const checkout = await stripe.checkout.sessions.retrieve(checkoutId);
  const subscriptionId = checkout.metadata?.advertiserSubscriptionId;
  if (!subscriptionId || checkout.metadata?.userId !== session.userId) throw new Error('Stripe checkout could not be verified');
  await settleAdvertiserCheckout(checkout);
  const row = await prisma.advertiserSubscription.findFirst({
    where: { id: subscriptionId, userId: session.userId, provider: 'stripe', providerPaymentId: checkoutId },
  });
  if (!row) throw new Error('Stripe checkout could not be matched');
  return row;
}
