import { wooProducts } from '@/lib/supplier-checkout';
import { isEproloProduct } from './eprolo';
import { eproloRates } from './eprolo-shipping';
import { hertwillRates } from './hertwill-shipping';
import type { CartItem, Cart } from "@/types";
import { freight, shippingOptions } from "./cj-shipping";
import { shippingCountry } from "./shipping-countries";
import {
  compareRates,
  rateKey,
  variantKey,
  type ShippingRate,
} from "./shipping-rates";
import { prisma } from "@/db/prisma";

const cache = new Map<
  string,
  { until: number; data: ReturnType<typeof freight> }
>();
function fares(id: string, origin: string, country: string, qty: number) {
  const key = JSON.stringify([id, origin, country, qty]);
  const cached = cache.get(key);
  if (cached && cached.until > Date.now()) return cached.data;
  if (cache.size >= 500) cache.delete(cache.keys().next().value!);
  const data = freight(id, origin, country, qty).catch((error) => {
    cache.delete(key);
    throw error;
  });
  cache.set(key, { until: Date.now() + 300000, data });
  return data;
}

type Line = Pick<CartItem, "productId" | "variation" | "qty">;
export async function availableRates(item: Line, destination: string) {
  const country = shippingCountry(destination);
  const product = await prisma.product.findFirst({
    where: { id: item.productId, adHidden: false },
    select: { supplierSku: true, stock: true, specifications: true, variants: true },
  });
  if (!product || product.stock < item.qty)
    throw Error("Not enough stock for this quantity.");
  if (isEproloProduct(product.specifications))
    return eproloRates(product.variants, item.variation, country, item.qty);
  const hertwill = hertwillRates(product.specifications, country, item.qty);
  if (hertwill) return hertwill;
  const [woo] = await wooProducts([item.productId]);
  if (woo) return [{ method: "Standard shipping", country, origin: "Store", days: "", cents: woo.shippingCents }];
  if (!product.supplierSku)
    throw Error("No shipping service configured for this item.");
  const variants = await shippingOptions(product.supplierSku);
  const key = variantKey(item.variation);
  const variant =
    variants.find((v) => v.label === item.variation) ??
    variants.find((v) => v.label === key) ??
    (variants.length === 1 ? variants[0] : undefined);
  if (!variant) throw Error("Select a valid variation to see shipping.");
  const origins = [
    ...new Set(
      variant.warehouses.filter((w) => w.stock >= item.qty).map((w) => w.code),
    ),
  ];
  const results = await Promise.all(
    origins.map(async (origin) => {
      const rates = await fares(variant.id, origin, country, item.qty);
      return rates.map((r) => ({
        method: r.logisticName,
        country,
        origin,
        days: r.logisticAging?.trim() ?? "",
        cents: Math.round(r.logisticPrice * 100),
      }));
    }),
  );
  const unique = new Map<string, ShippingRate>();
  for (const rate of results.flat().sort(compareRates)) {
    if (!unique.has(rateKey(rate))) unique.set(rateKey(rate), rate);
  }
  if (!unique.size)
    throw Error(
      "No delivery options for this variation, quantity and country.",
    );
  return [...unique.values()];
}

export async function quoteLine(item: CartItem, destination: string) {
  const rates = await availableRates(item, destination);
  const choice = item.shipping;
  const manual = Boolean(choice?.manual && choice.country === rates[0].country);
  const selected =
    manual && choice
      ? rates.find((r) => rateKey(r) === rateKey(choice))
      : rates[0];
  if (!selected)
    throw Error(
      "This shipping service is unavailable. Choose another service in your cart.",
    );
  // Always replace browser-provided amounts with supplier rates.
  item.shipping = { ...selected, manual };
}

export function shippingTotal(items: CartItem[]) {
  return (
    items.reduce((sum, item) => sum + (item.shipping?.cents ?? 0), 0) / 100
  );
}

export async function quoteCheckout(cart: Cart, country: string) {
  await Promise.all(cart.items.map((item) => quoteLine(item, country)));
  cart.shippingPrice = shippingTotal(cart.items).toFixed(2);
  cart.totalPrice = (
    Number(cart.itemsPrice) + Number(cart.shippingPrice)
  ).toFixed(2);
}

// Capture the services actually shown at checkout, including equal-price changes.
export function shippingSnapshot(items: CartItem[]) {
  return JSON.stringify(
    items.map(({ productId, styleNumber, color, variation, qty, shipping }) => [
      productId,
      styleNumber,
      color,
      variation,
      qty,
      shipping?.country,
      shipping?.origin,
      shipping?.method,
      shipping?.days,
      shipping?.cents,
    ]),
  );
}
