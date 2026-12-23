import {
  getShippingOptions,
  getShippingRates,
  getDestinations,
} from "@/lib/actions/shipping.actions";
import { requireAdmin } from "@/lib/auth-guard";
import { prisma } from "@/db/prisma";
import { shippingOptions, freight, destinations } from "@/lib/cj-shipping";
import { shippingCountries } from "@/lib/shipping-countries";

jest.mock("@/lib/supplier-checkout", () => ({ wooProducts: jest.fn() }));
jest.mock("@/lib/auth-guard", () => ({ requireAdmin: jest.fn() }));
jest.mock("@/db/prisma", () => ({
  prisma: {
    user: { findFirst: jest.fn() },
    product: { findUnique: jest.fn() },
  },
}));
jest.mock("@/lib/cj-shipping", () => ({
  shippingOptions: jest.fn(),
  freight: jest.fn(),
  destinations: jest.fn(),
}));

const product = "338c0dd1-42b6-4d31-8ed5-eaaa16df7912";
beforeEach(() => {
  jest.resetAllMocks();
  (requireAdmin as jest.Mock).mockResolvedValue({ user: { id: "admin" } });
  (prisma.user.findFirst as jest.Mock).mockResolvedValue({ id: "admin" });
  (prisma.product.findUnique as jest.Mock).mockResolvedValue({
    supplierSku: "ABC",
  });
  (shippingOptions as jest.Mock).mockResolvedValue([
    { id: "gold", sku: "ABC-Gold", warehouses: [{ code: "CN" }] },
  ]);
});

test("every shipping action checks the session before querying products", async () => {
  (requireAdmin as jest.Mock).mockRejectedValue(new Error("unauthorized"));
  await expect(getShippingOptions(product)).rejects.toThrow("unauthorized");
  await expect(getShippingRates(product, "gold", "CN", "US")).rejects.toThrow(
    "unauthorized",
  );
  await expect(
    getDestinations(product, "gold", "CN", "Carrier"),
  ).rejects.toThrow("unauthorized");
  expect(prisma.product.findUnique).not.toHaveBeenCalled();
  expect(shippingOptions).not.toHaveBeenCalled();
});

test("a banned or demoted admin cannot access the supplier", async () => {
  (prisma.user.findFirst as jest.Mock).mockResolvedValue(null);
  expect(await getShippingOptions(product)).toBeNull();
  expect(prisma.user.findFirst).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { id: "admin", role: "admin", bannedAt: null },
    }),
  );
  expect(shippingOptions).not.toHaveBeenCalled();
});

test("rejects unmatched variants, out-of-stock origins and invalid country codes", async () => {
  expect(await getShippingRates(product, "silver", "CN", "US")).toBeNull();
  expect(await getShippingRates(product, "gold", "CA", "US")).toBeNull();
  expect(await getShippingRates(product, "gold", "CN", "ZZ")).toBeNull();
  expect(freight).not.toHaveBeenCalled();
});

test("uses the stored SKU and matching supplier variant for freight and coverage", async () => {
  await getShippingRates(product, "gold", "CN", "US");
  await getDestinations(product, "gold", "CN", "Carrier");
  expect(shippingOptions).toHaveBeenCalledWith("ABC");
  expect(freight).toHaveBeenCalledWith("gold", "CN", "US");
  expect(destinations).toHaveBeenCalledWith("ABC-Gold", "CN", "Carrier");
  expect(new Set(shippingCountries.map((c) => c.code)).size).toBe(250);
});

test("quotes the quantity in the cart and checks warehouse stock", async () => {
  (shippingOptions as jest.Mock).mockResolvedValue([
    { id: "gold", warehouses: [{ code: "CN", stock: 2 }] },
  ]);
  await getShippingRates(product, "gold", "CN", "US", 2);
  expect(freight).toHaveBeenCalledWith("gold", "CN", "US", 2);
  expect(await getShippingRates(product, "gold", "CN", "US", 3)).toEqual([]);
  expect(freight).toHaveBeenCalledTimes(1);
});
