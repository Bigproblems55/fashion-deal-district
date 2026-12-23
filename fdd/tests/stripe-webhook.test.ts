/** @jest-environment node */
import { beforeEach, expect, jest, test } from "@jest/globals";
import Stripe from "stripe";
import { NextRequest } from "next/server";
import { POST } from "../app/api/webhooks/stripe/route";
import { updateOrderToPaid } from "@/lib/record-order-payment";

const mockList = jest.fn<
  (params: Stripe.Checkout.SessionListParams) => Promise<{ data: (typeof checkout)[] }>
>();
const mockRetrieve = jest.fn<(id: string) => Promise<typeof intent>>();
jest.mock("stripe", () => {
  const actual = jest.requireActual<typeof Stripe>("stripe");
  return {
    __esModule: true,
    default: Object.assign(
      jest.fn(() => ({
        checkout: { sessions: { list: mockList } },
        paymentIntents: { retrieve: mockRetrieve },
      })),
      { webhooks: actual.webhooks },
    ),
  };
});
jest.mock("@/lib/record-order-payment", () => ({
  updateOrderToPaid: jest.fn(),
}));
let mockStatus = "pending";
type StatusUpdate = {
  where: { status: string };
  data: { status: string; remainingSlugQuantity?: number };
};
const mockUpdate = jest.fn(({ where, data }: StatusUpdate) => {
  if (where.status === mockStatus) mockStatus = data.status;
});
jest.mock("@/db/prisma", () => ({
  prisma: {
    advertiserSubscription: {
      findFirst: async () => ({ amount: 2, duration: "3-days" }),
      updateMany: (args: StatusUpdate) => mockUpdate(args),
    },
    advertiserProductAddonPurchase: {
      findFirst: async () => ({
        amount: 25,
        slugQuantity: 1,
        clickThroughQuantity: 0,
      }),
      updateMany: (args: StatusUpdate) => mockUpdate(args),
    },
    order: {
      findUnique: async () => ({
        paymentMethod: "Stripe",
        totalPrice: "2.00",
        isPaid: false,
        paymentResult: { id: "pi_order" },
      }),
    },
  },
}));

const checkout = {
  id: "cs_demo",
  mode: "payment",
  currency: "usd",
  amount_total: 200,
  payment_status: "paid",
  metadata: { userId: "user", advertiserSubscriptionId: "sub" },
};
const intent = {
  id: "pi_demo",
  status: "succeeded",
  amount_received: 200,
  currency: "usd",
  metadata: { advertiserSubscriptionId: "sub" },
};
const secret = "whsec_fixture";
beforeEach(() => {
  process.env.STRIPE_SECRET_KEY = "sk_test_fixture";
  process.env.STRIPE_WEBHOOK_SECRET = secret;
  mockStatus = "pending";
  mockList.mockResolvedValue({ data: [checkout] });
  mockRetrieve.mockResolvedValue(intent);
});
async function deliver(type: string, object: unknown, valid = true) {
  const payload = JSON.stringify({
    id: "evt_fixture",
    object: "event",
    livemode: false,
    type,
    data: { object },
  });
  const signature = Stripe.webhooks.generateTestHeaderString({
    payload,
    secret: valid ? secret : "wrong",
  });
  return POST(
    new NextRequest("http://localhost/api/webhooks/stripe", {
      method: "POST",
      headers: { "stripe-signature": signature },
      body: payload,
    }),
  );
}

test("rejects a bad signature before fulfillment", async () => {
  expect(
    (await deliver("checkout.session.completed", checkout, false)).status,
  ).toBe(400);
  expect(mockUpdate).not.toHaveBeenCalled();
});
test("unpaid checkout waits for async success and never reactivates on retry", async () => {
  await deliver("checkout.session.completed", {
    ...checkout,
    payment_status: "unpaid",
  });
  expect(mockStatus).toBe("pending");
  await deliver("checkout.session.async_payment_succeeded", checkout);
  expect(mockStatus).toBe("active");
  expect(mockUpdate).toHaveBeenCalledWith(
    expect.objectContaining({
      where: {
        id: "sub",
        providerPaymentId: "cs_demo",
        userId: "user",
        provider: "stripe",
        status: "pending",
      },
    }),
  );
  await deliver("checkout.session.async_payment_failed", {
    ...checkout,
    payment_status: "unpaid",
  });
  expect(mockStatus).toBe("active");
});
test("failed attempt leaves a retry possible, terminal checkout failure does not activate", async () => {
  await deliver("payment_intent.payment_failed", {
    ...intent,
    status: "requires_payment_method",
  });
  expect(mockUpdate).not.toHaveBeenCalled();
  await deliver("checkout.session.async_payment_failed", {
    ...checkout,
    payment_status: "unpaid",
  });
  expect(mockStatus).toBe("failed");
});
test("Cash App success resolves the associated Checkout session", async () => {
  expect((await deliver("payment_intent.succeeded", intent)).status).toBe(200);
  expect(mockList).toHaveBeenCalledWith({
    payment_intent: "pi_demo",
    limit: 1,
  });
  expect(mockStatus).toBe("active");
});
test("existing charge endpoint verifies its intent before fulfillment", async () => {
  await deliver("charge.succeeded", {
    payment_intent: "pi_demo",
    metadata: intent.metadata,
  });
  expect(mockRetrieve).toHaveBeenCalledWith("pi_demo");
  expect(mockStatus).toBe("active");
});
test("paid add-on grants the purchased quantity only to a pending row", async () => {
  await deliver("checkout.session.completed", {
    ...checkout,
    amount_total: 2500,
    metadata: { advertiserProductAddonPurchaseId: "addon", userId: "user" },
  });
  expect(mockStatus).toBe("paid");
  expect(mockUpdate.mock.calls[0][0].data.remainingSlugQuantity).toBe(1);
});
test("order fulfillment uses the verified intent", async () => {
  await deliver("payment_intent.succeeded", {
    ...intent,
    id: "pi_order",
    metadata: { orderId: "order" },
  });
  expect(updateOrderToPaid).toHaveBeenCalledWith(
    expect.objectContaining({
      orderId: "order",
      paymentResult: expect.objectContaining({
        id: "pi_order",
        pricePaid: "2.00",
      }),
    }),
  );
});
test("mismatched amounts do not grant access", async () => {
  const log = jest.spyOn(console, "error").mockImplementation(() => {});
  try {
    expect(
      (
        await deliver("checkout.session.completed", {
          ...checkout,
          amount_total: 1,
        })
      ).status,
    ).toBe(500);
    expect(mockUpdate).not.toHaveBeenCalled();
  } finally {
    log.mockRestore();
  }
});

test("accepts the previous destination during secret rotation", async () => {
  process.env.STRIPE_WEBHOOK_SECRET = "whsec_new";
  process.env.STRIPE_WEBHOOK_SECRET_PREVIOUS = secret;
  try {
    expect((await deliver("tax_rate.updated", {})).status).toBe(200);
    expect((await deliver("tax_rate.updated", {}, false)).status).toBe(400);
  } finally {
    delete process.env.STRIPE_WEBHOOK_SECRET_PREVIOUS;
  }
});

test("accepts tax above the stored plan price and rejects unexplained differences", async () => {
  const taxed = {
    ...checkout,
    amount_subtotal: 200,
    amount_total: 218,
    total_details: { amount_tax: 18 },
  };
  expect((await deliver("checkout.session.completed", taxed)).status).toBe(200);
  expect(mockStatus).toBe("active");
  const log = jest.spyOn(console, "error").mockImplementation(() => {});
  try {
    await expect(
      deliver("checkout.session.completed", { ...taxed, amount_total: 205 }),
    ).resolves.toMatchObject({ status: 500 });
    expect(log).toHaveBeenCalledWith(
      "Stripe webhook processing failed",
      "evt_fixture",
      "checkout.session.completed",
    );
  } finally {
    log.mockRestore();
  }
});
