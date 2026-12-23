/** @jest-environment node */
import { checkoutTax, taxRequest } from "../lib/stripe-tax";
import type { CartItem } from "@/types";

process.env.STRIPE_SECRET_KEY = "sk_test_fixture";
const mockCalculate = jest.fn();
jest.mock("stripe", () =>
  jest.fn(() => ({ tax: { calculations: { create: mockCalculate } } })),
);
const address = {
  fullName: "Shopper",
  streetAddress: "123 Main St",
  city: "Seattle",
  state: "WA",
  postalCode: "98101",
  country: "United States",
};
const items = [
  { productId: "a", qty: 2, price: "10.00" },
  { productId: "a", qty: 1, price: "10.00" },
] as CartItem[];

test("uses shipping location and allocates a $5 discount without losing cents", async () => {
  mockCalculate.mockResolvedValueOnce({
    id: "taxcalc_test",
    amount_total: 3780,
    tax_amount_exclusive: 280,
  });
  expect(await checkoutTax(address, items, 10, 35)).toEqual({
    taxPrice: "2.80",
    totalPrice: "37.80",
    calculationId: "taxcalc_test",
  });
  expect(mockCalculate.mock.calls[0][0]).toMatchObject({
    customer_details: {
      address_source: "shipping",
      address: { country: "US", postal_code: "98101" },
    },
    line_items: [
      { amount: 1667, quantity: 2, reference: "a-0" },
      { amount: 833, reference: "a-1" },
    ],
    shipping_cost: { amount: 1000 },
  });
});
test("handles free shipping and rejects unknown countries", () => {
  expect(
    taxRequest({ ...address, country: "USA" }, items, 0, 30).shipping_cost,
  ).toBeUndefined();
  expect(() =>
    taxRequest({ ...address, country: "unknown" }, items, 0, 30),
  ).toThrow(/country/);
});
test("blocks checkout on Stripe errors and inconsistent totals", async () => {
  const log = jest.spyOn(console, "error").mockImplementation(() => {});
  try {
    mockCalculate
      .mockRejectedValueOnce({ code: "customer_tax_location_invalid" })
      .mockResolvedValueOnce({ amount_total: 1, tax_amount_exclusive: 0 });
    await expect(checkoutTax(address, items, 0, 30)).rejects.toThrow(
      /postal code/,
    );
    await expect(checkoutTax(address, items, 0, 30)).rejects.toThrow(
      /unavailable/,
    );
  } finally {
    log.mockRestore();
  }
});
