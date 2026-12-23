import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { updateOrderToPaid } from "@/lib/record-order-payment";
import { prisma } from "@/db/prisma";
import { settleAdvertiserCheckout } from "@/lib/stripe-advertiser";

async function handleIntent(stripe: Stripe, intent: Stripe.PaymentIntent) {
  if (intent.status !== "succeeded" || intent.currency !== "usd") return;
  const {
    advertiserSubscriptionId,
    advertiserProductAddonPurchaseId,
    orderId,
  } = intent.metadata;
  if (advertiserSubscriptionId || advertiserProductAddonPurchaseId) {
    const sessions = await stripe.checkout.sessions.list({
      payment_intent: intent.id,
      limit: 1,
    });
    const checkout = sessions.data[0];
    if (
      !checkout ||
      checkout.amount_total !== intent.amount_received ||
      checkout.metadata?.advertiserSubscriptionId !==
        advertiserSubscriptionId ||
      checkout.metadata?.advertiserProductAddonPurchaseId !==
        advertiserProductAddonPurchaseId
    ) {
      throw new Error("Checkout could not be matched to payment");
    }
    await settleAdvertiserCheckout(checkout);
    return;
  }
  if (!orderId) return;
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      isPaid: true,
      delayRefundRequestedAt: true,
      paymentMethod: true,
      totalPrice: true,
      paymentResult: true,
    },
  });
  if (!order || order.isPaid || order.delayRefundRequestedAt) return;
  const stored = order.paymentResult as { id?: string } | null;
  if (
    order.paymentMethod.toLowerCase() !== "stripe" ||
    stored?.id !== intent.id ||
    Math.round(Number(order.totalPrice) * 100) !== intent.amount_received
  ) {
    throw new Error("Order payment mismatch");
  }
  await updateOrderToPaid({
    orderId,
    paymentResult: {
      id: intent.id,
      status: intent.status,
      email_address: intent.receipt_email ?? "",
      pricePaid: (intent.amount_received / 100).toFixed(2),
    },
  });
}

export async function POST(req: NextRequest) {
  const signature = req.headers.get("stripe-signature");
  const secrets = [
    process.env.STRIPE_WEBHOOK_SECRET,
    process.env.STRIPE_WEBHOOK_SECRET_PREVIOUS,
  ]
    .map((value) => value?.trim())
    .filter((value): value is string => Boolean(value));
  const key = process.env.STRIPE_SECRET_KEY;
  if (!secrets.length || !key)
    return NextResponse.json(
      { message: "Stripe webhook is not configured" },
      { status: 500 },
    );
  if (!signature)
    return NextResponse.json(
      { message: "Missing Stripe signature" },
      { status: 400 },
    );
  const body = await req.text();
  let event: Stripe.Event | undefined;
  for (const secret of secrets) {
    try {
      event = Stripe.webhooks.constructEvent(body, signature, secret);
      break;
    } catch {
      continue;
    }
  }
  if (!event) {
    return NextResponse.json(
      { message: "Invalid Stripe signature" },
      { status: 400 },
    );
  }
  if (event.livemode !== /^(sk|rk)_live_/.test(key)) {
    return NextResponse.json(
      { message: "Stripe mode mismatch" },
      { status: 400 },
    );
  }
  try {
    const stripe = new Stripe(key);
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
      case "checkout.session.async_payment_failed":
        await settleAdvertiserCheckout(
          event.data.object,
          event.type === "checkout.session.async_payment_failed",
        );
        break;
      case "payment_intent.succeeded":
        await handleIntent(stripe, event.data.object);
        break;
      case "payment_intent.payment_failed":
        // A failed attempt can still be retried in the same Checkout session.
        // Never grant benefits or reverse a later successful payment.
        console.info("Stripe payment attempt failed", event.id);
        break;
      case "charge.succeeded": {
        const charge = event.data.object;
        const id =
          typeof charge.payment_intent === "string"
            ? charge.payment_intent
            : charge.payment_intent?.id;
        if (
          id &&
          (charge.metadata.orderId ||
            charge.metadata.advertiserSubscriptionId ||
            charge.metadata.advertiserProductAddonPurchaseId)
        ) {
          await handleIntent(stripe, await stripe.paymentIntents.retrieve(id));
        }
        break;
      }
    }
    return NextResponse.json({ received: true });
  } catch {
    console.error("Stripe webhook processing failed", event.id, event.type);
    return NextResponse.json(
      { message: "Unable to process Stripe event" },
      { status: 500 },
    );
  }
}
