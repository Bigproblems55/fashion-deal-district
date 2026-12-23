import { wooProducts } from "@/lib/supplier-checkout";
jest.mock("@/lib/supplier-checkout", () => ({ wooProducts: jest.fn() }));
import { shippingSnapshot, quoteCheckout, quoteLine, availableRates } from "@/lib/cart-shipping";
import { freight, shippingOptions } from "@/lib/cj-shipping";
import { prisma } from "@/db/prisma";
import type { CartItem } from "@/types";

jest.mock("@/db/prisma", () => ({
  prisma: { product: { findFirst: jest.fn() } },
}));
jest.mock("@/lib/cj-shipping", () => ({
  shippingOptions: jest.fn(),
  freight: jest.fn(),
}));

const item = (): CartItem => ({
  productId: "shoe",
  name: "shoe",
  slug: "shoe",
  price: "60.00",
  image: "shoe.webp",
  qty: 2,
  variation: "Color: Black · Size: 38",
});
const rate = (
  logisticName: string,
  logisticPrice: number,
  logisticAging: string | null,
) => ({ logisticName, logisticPrice, logisticAging });
let id = 0;
beforeEach(() => {
  jest.resetAllMocks();
  (wooProducts as jest.Mock).mockResolvedValue([]);
  id++;
  (prisma.product.findFirst as jest.Mock).mockResolvedValue({
    supplierSku: "shoe",
    stock: 12,
  });
  (shippingOptions as jest.Mock).mockResolvedValue([
    { label: "Red-38", id: "red", warehouses: [] },
    {
      label: "Black-38",
      id: String(id),
      warehouses: [
        { code: "US", stock: 1 },
        { code: "CN", stock: 5 },
      ],
    },
  ]);
  (freight as jest.Mock).mockResolvedValue([
    rate("Unknown", 1, null),
    rate("Economy", 3, "7-10"),
    rate("Premium", 17, "2-4"),
    rate("Express", 12.52, "2-4"),
  ]);
});

test("EPROLO items never request shipping from another supplier", async () => {
  (prisma.product.findFirst as jest.Mock).mockResolvedValue({
    supplierSku: "EP-1", stock: 12, specifications: { eprolo: { id: "123" } },
  });
  await expect(availableRates(item(), "US")).rejects.toThrow("EPROLO");
  expect(wooProducts).not.toHaveBeenCalled();
  expect(shippingOptions).not.toHaveBeenCalled();
});

test("fastest delivery window then lowest fare, including carts over $100", async () => {
  const cart = {
    items: [item()],
    itemsPrice: "120.00",
    totalPrice: "120.00",
    shippingPrice: "0.00",
    taxPrice: "0.00",
    sessionCartId: "test",
  };
  await quoteCheckout(cart, "United States");
  expect(freight).toHaveBeenCalledWith(String(id), "CN", "US", 2);
  expect(freight).toHaveBeenCalledTimes(1);
  expect(cart.items[0].shipping).toMatchObject({
    method: "Express",
    manual: false,
  });
  expect(cart.shippingPrice).toBe("12.52");
  expect(cart.totalPrice).toBe("132.52");
});

test("honors explicit service, rejects forged amounts, requotes for destination", async () => {
  const line = item();
  line.shipping = {
    origin: "CN",
    method: "Economy",
    country: "US",
    days: "0",
    cents: 0,
    manual: true,
  };
  await quoteLine(line, "USA");
  expect(line.shipping).toMatchObject({
    method: "Economy",
    days: "7-10",
    cents: 300,
  });
  await quoteLine(line, "Canada");
  expect(line.shipping).toMatchObject({
    country: "CA",
    method: "Express",
    manual: false,
  });
});

test("adds quantity-specific line quotes once and handles single day estimates", async () => {
  (freight as jest.Mock).mockResolvedValueOnce([
    rate("Next", 5.21, "1"),
    rate("Saver", 2, "1-3"),
  ]);
  const cart = {
    items: [item(), { ...item(), qty: 3 }],
    itemsPrice: "300.00",
    totalPrice: "300.00",
    shippingPrice: "0.00",
    taxPrice: "0.00",
    sessionCartId: "test",
  };
  await quoteCheckout(cart, "US");
  expect(cart.shippingPrice).toBe("17.73");
  expect(freight).toHaveBeenCalledWith(String(id), "CN", "US", 3);
});

test("no silent fallback to free shipping or $10 when CJ has no service", async () => {
  (freight as jest.Mock).mockResolvedValue([]);
  await expect(quoteLine(item(), "US")).rejects.toThrow("No delivery options");
});
test("rejects unavailable manual choices and unknown variants", async () => {
  const line = item();
  line.shipping = {
    origin: "CN",
    method: "Expired",
    country: "US",
    days: "2",
    cents: 1,
    manual: true,
  };
  await expect(quoteLine(line, "US")).rejects.toThrow("unavailable");
  await expect(
    availableRates({ ...line, variation: "Wrong" }, "US"),
  ).rejects.toThrow("variation");
});

test('same-price service changes require a new checkout review', async () => {
  const line = item();
  await quoteLine(line, 'US');
  const before = shippingSnapshot([line]);
  line.shipping!.method = 'Different service';
  expect(shippingSnapshot([line])).not.toEqual(before);
});

test("WooCommerce lines use the private test rate without requesting CJ freight", async () => {
  (wooProducts as jest.Mock).mockResolvedValue([{ shippingCents: 425, shop: "DropCommerce" }]);
  const rates = await availableRates(item(), "US");
  expect(rates).toEqual([{ method: "Standard shipping", origin: "Store", country: "US", days: "", cents: 425 }]);
  expect(shippingOptions).not.toHaveBeenCalled();
  expect(freight).not.toHaveBeenCalled();
});
