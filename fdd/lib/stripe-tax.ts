import type Stripe from "stripe";
import { getStripeServer } from "./stripe-server";
import type { CartItem, ShippingAddress } from "@/types";
import { shippingCountry } from "./shipping-countries";

export function taxRequest(
  address: ShippingAddress,
  items: CartItem[],
  shipping: number,
  subtotal: number,
) {
  const country = shippingCountry(address.country);

  const amounts = items.map(
    (item) => Math.round(Number(item.price) * 100) * item.qty,
  );
  const gross = amounts.reduce((a, b) => a + b, 0);
  const net = Math.round(subtotal * 100);
  if (
    !Number.isSafeInteger(net) ||
    net < 0 ||
    net > gross + Math.round(shipping * 100)
  )
    throw new Error("Check your cart total.");
  // Apply discounts to goods first. Round cumulative shares to preserve every cent.
  const goods = Math.max(0, net - Math.round(shipping * 100));
  let cumulative = 0;
  let allocated = 0;
  const line_items = items.map((item, index) => {
    cumulative += amounts[index];
    const next = gross ? Math.round((cumulative * goods) / gross) : 0;
    const amount = next - allocated;
    allocated = next;
    return {
      amount,
      quantity: item.qty,
      reference: item.productId + "-" + index,
      tax_behavior: "exclusive" as const,
      tax_code: "txcd_99999999",
    };
  });
  return {
    currency: "usd",
    customer_details: {
      address_source: "shipping" as const,
      address: {
        country,
        line1: address.streetAddress.trim(),
        city: address.city.trim(),
        postal_code: address.postalCode.trim(),
        state: address.state.trim(),
      },
    },
    line_items,
    ...(net > goods && {
      shipping_cost: {
        amount: net - goods,
        tax_behavior: "exclusive" as const,
      },
    }),
  };
}

export async function checkoutTax(...args: Parameters<typeof taxRequest>) {
  const request = taxRequest(...args);
  const net = Math.round(args[3] * 100);
  if (!net)
    return { taxPrice: "0.00", totalPrice: "0.00", calculationId: null };
  try {
    const stripe = getStripeServer();
    const calculation = await stripe.tax.calculations.create(request);
    const tax = calculation.tax_amount_exclusive;
    if (net + tax !== calculation.amount_total)
      throw new Error("Tax total mismatch");
    return {
      taxPrice: (tax / 100).toFixed(2),
      totalPrice: (calculation.amount_total / 100).toFixed(2),
      calculationId: calculation.id,
    };
  } catch (error) {
    const { code, requestId } = error as Stripe.errors.StripeError;
    console.error("Stripe Tax calculation failed", { code, requestId });
    if (
      code === "customer_tax_location_invalid" ||
      code === "shipping_address_invalid"
    )
      throw new Error(
        "Check your shipping address and postal code to calculate tax.",
      );
    throw new Error("Tax calculation is unavailable. Please try again later.");
  }
}
