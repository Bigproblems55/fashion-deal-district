'use server';

import { getStripeServer } from '../stripe-server';
import { settleAdvertiserCheckout } from '@/lib/stripe-advertiser';
import { auth } from '@/auth';
import { prisma } from '@/db/prisma';
import { paypal } from '@/lib/paypal';
import { SERVER_URL } from '@/lib/constants';
import { formatError } from '@/lib/utils';
import { productAddonUnitPrices, subscriptionTiers, type SubscriptionTier } from '@/lib/advertiser-subscriptions';

const MAX_ADDONS_PER_CHECKOUT = 100;

async function requireAdvertiser() {
  const session = await auth();
  if (!session?.user?.id) throw new Error('Please sign in with an advertiser account');
  if (session.user.role !== 'useradvertiser' && session.user.role !== 'admin') throw new Error('An advertiser account is required');
  return { userId: session.user.id, email: session.user.email };
}

async function validateSelection(tierValue: string, slugValue: number, clickThroughValue: number) {
  const session = await requireAdvertiser();
  if (!subscriptionTiers.includes(tierValue as SubscriptionTier)) throw new Error('Invalid advertising tier');
  const tier = tierValue as SubscriptionTier;
  const slugQuantity = Number(slugValue);
  const clickThroughQuantity = Number(clickThroughValue);
  const quantity = slugQuantity + clickThroughQuantity;
  if (!Number.isInteger(slugQuantity) || slugQuantity < 0 || !Number.isInteger(clickThroughQuantity) || clickThroughQuantity < 0) throw new Error('Product quantities must be whole numbers');
  if (quantity < 1 || quantity > MAX_ADDONS_PER_CHECKOUT) throw new Error(`Choose between 1 and ${MAX_ADDONS_PER_CHECKOUT} products`);
  const activeTier = await prisma.advertiserSubscription.findFirst({
    where: { userId: session.userId, tier: { equals: tier, mode: 'insensitive' }, status: 'active', endsAt: { gt: new Date() } },
    select: { id: true },
  });
  if (!activeTier) throw new Error(`An active ${tier} subscription is required`);
  const unitPrice = productAddonUnitPrices[tier];
  return { ...session, tier, slugQuantity, clickThroughQuantity, quantity, unitPrice, amount: quantity * unitPrice };
}

async function activatePurchase(id: string, providerPaymentId: string) {
  const purchase = await prisma.advertiserProductAddonPurchase.findUnique({ where: { id } });
  if (!purchase) throw new Error('Product add-on purchase not found');
  if (purchase.status === 'paid') return purchase;
  return prisma.advertiserProductAddonPurchase.update({
    where: { id },
    data: {
      status: 'paid',
      providerPaymentId,
      remainingSlugQuantity: purchase.slugQuantity,
      remainingClickThroughQuantity: purchase.clickThroughQuantity,
      paidAt: new Date(),
    },
  });
}

export async function createStripeProductAddonCheckout(tierValue: string, slugQuantity: number, clickThroughQuantity: number) {
  try {
    const selection = await validateSelection(tierValue, slugQuantity, clickThroughQuantity);
    const stripe = getStripeServer();
    const purchase = await prisma.advertiserProductAddonPurchase.create({
      data: { userId: selection.userId, tier: selection.tier, slugQuantity: selection.slugQuantity, clickThroughQuantity: selection.clickThroughQuantity, unitPrice: selection.unitPrice, amount: selection.amount, provider: 'stripe' },
    });
    const checkout = await stripe.checkout.sessions.create({
      mode: 'payment',
      automatic_tax: { enabled: true },
      billing_address_collection: 'required',
      customer_email: selection.email || undefined,
      line_items: [{
        quantity: selection.quantity,
        price_data: { currency: 'usd', tax_behavior: 'exclusive', unit_amount: selection.unitPrice * 100, product_data: { tax_code: 'txcd_10701000', name: `${selection.tier} advertiser product add-on` } },
      }],
      metadata: { advertiserProductAddonPurchaseId: purchase.id, userId: selection.userId },
      payment_intent_data: { metadata: { advertiserProductAddonPurchaseId: purchase.id } },
      success_url: `${SERVER_URL}/advertiser/product-addons/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${SERVER_URL}/advertiser`,
    });
    await prisma.advertiserProductAddonPurchase.update({ where: { id: purchase.id }, data: { providerPaymentId: checkout.id } });
    if (!checkout.url) throw new Error('Stripe did not return a checkout URL');
    return { success: true as const, url: checkout.url };
  } catch (error) {
    return { success: false as const, message: formatError(error) };
  }
}

export async function activateStripeProductAddonPurchase(checkoutId: string) {
  const session = await requireAdvertiser();
  const stripe = getStripeServer();
  const checkout = await stripe.checkout.sessions.retrieve(checkoutId);
  const purchaseId = checkout.metadata?.advertiserProductAddonPurchaseId;
  if (!purchaseId || checkout.metadata?.userId !== session.userId) throw new Error('Stripe checkout could not be verified');
  await settleAdvertiserCheckout(checkout);
  const row = await prisma.advertiserProductAddonPurchase.findFirst({
    where: { id: purchaseId, userId: session.userId, provider: 'stripe', providerPaymentId: checkoutId },
  });
  if (!row) throw new Error('Stripe checkout could not be matched');
  return row;
}

export async function createPayPalProductAddonOrder(tierValue: string, slugQuantity: number, clickThroughQuantity: number) {
  try {
    const selection = await validateSelection(tierValue, slugQuantity, clickThroughQuantity);
    const purchase = await prisma.advertiserProductAddonPurchase.create({
      data: { userId: selection.userId, tier: selection.tier, slugQuantity: selection.slugQuantity, clickThroughQuantity: selection.clickThroughQuantity, unitPrice: selection.unitPrice, amount: selection.amount, provider: 'paypal' },
    });
    const order = await paypal.createOrder(selection.amount);
    await prisma.advertiserProductAddonPurchase.update({ where: { id: purchase.id }, data: { providerPaymentId: order.id } });
    return { success: true as const, orderId: order.id as string };
  } catch (error) {
    return { success: false as const, message: formatError(error) };
  }
}

export async function approvePayPalProductAddonOrder(orderId: string) {
  try {
    const session = await requireAdvertiser();
    const purchase = await prisma.advertiserProductAddonPurchase.findFirst({ where: { userId: session.userId, provider: 'paypal', providerPaymentId: orderId, status: 'pending' } });
    if (!purchase) throw new Error('Product add-on payment was not found');
    const capture = await paypal.capturePayment(orderId);
    const paid = Number(capture.purchase_units?.[0]?.payments?.captures?.[0]?.amount?.value);
    if (capture.status !== 'COMPLETED' || capture.id !== orderId || paid !== Number(purchase.amount)) throw new Error('PayPal product add-on payment could not be verified');
    await activatePurchase(purchase.id, orderId);
    return { success: true as const };
  } catch (error) {
    return { success: false as const, message: formatError(error) };
  }
}
