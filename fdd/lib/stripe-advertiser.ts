import type Stripe from "stripe";
import { prisma } from "@/db/prisma";
import {
  subscriptionEndDate,
  type SubscriptionDuration,
} from "./advertiser-subscriptions";

// Shared by signed webhook deliveries and server-retrieved Checkout sessions.
// Only the first successful delivery can grant time or add-on credits.
export async function settleAdvertiserCheckout(
  checkout: Stripe.Checkout.Session,
  failed = false,
) {
  const { advertiserSubscriptionId, advertiserProductAddonPurchaseId, userId } =
    checkout.metadata ?? {};
  if (!advertiserSubscriptionId && !advertiserProductAddonPurchaseId) return;
  if (
    !userId ||
    checkout.mode !== "payment" ||
    checkout.currency !== "usd" ||
    checkout.amount_total == null ||
    (advertiserSubscriptionId && advertiserProductAddonPurchaseId)
  ) {
    throw new Error("Invalid advertiser checkout");
  }
  if (!failed && checkout.payment_status !== "paid") return;
  if (failed && checkout.payment_status !== "unpaid") return;

  // Existing sessions predate automatic tax. Only subtract verified Stripe tax.
  const baseAmount =
    checkout.amount_total - (checkout.total_details?.amount_tax ?? 0);
  if (
    checkout.amount_subtotal != null &&
    baseAmount !== checkout.amount_subtotal
  ) {
    throw new Error("Advertiser checkout total mismatch");
  }
  const filter = { userId, provider: "stripe", providerPaymentId: checkout.id };
  const now = new Date();
  if (advertiserSubscriptionId) {
    const where = { ...filter, id: advertiserSubscriptionId };
    const row = await prisma.advertiserSubscription.findFirst({ where });
    if (!row || Math.round(Number(row.amount) * 100) !== baseAmount) {
      throw new Error("Subscription payment mismatch");
    }
    await prisma.advertiserSubscription.updateMany({
      where: { ...where, status: "pending" },
      data: failed
        ? { status: "failed" }
        : {
            status: "active",
            startsAt: now,
            endsAt: subscriptionEndDate(
              now,
              row.duration as SubscriptionDuration,
            ),
          },
    });
  } else if (advertiserProductAddonPurchaseId) {
    const where = { ...filter, id: advertiserProductAddonPurchaseId };
    const row = await prisma.advertiserProductAddonPurchase.findFirst({
      where,
    });
    if (!row || Math.round(Number(row.amount) * 100) !== baseAmount) {
      throw new Error("Add-on payment mismatch");
    }
    await prisma.advertiserProductAddonPurchase.updateMany({
      where: { ...where, status: "pending" },
      data: failed
        ? { status: "failed" }
        : {
            status: "paid",
            paidAt: now,
            remainingSlugQuantity: row.slugQuantity,
            remainingClickThroughQuantity: row.clickThroughQuantity,
          },
    });
  }
}
