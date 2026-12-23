"use server";
import { availableRates } from "@/lib/cart-shipping";
import { isEproloProduct } from "@/lib/eprolo";

import { z } from "zod";
import { prisma } from "@/db/prisma";
import { requireAdmin } from "@/lib/auth-guard";
import { destinations, freight, shippingOptions } from "@/lib/cj-shipping";
import { shippingCountries } from "@/lib/shipping-countries";

async function adminSku(productId: string) {
  const session = await requireAdmin();
  const id = session.user.id;
  if (!id || !z.uuid().safeParse(productId).success) return null;
  const admin = await prisma.user.findFirst({
    where: { id, role: "admin", bannedAt: null },
    select: { id: true },
  });
  if (!admin) return null;
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { supplierSku: true, specifications: true },
  });
  return isEproloProduct(product?.specifications) ? null : product?.supplierSku;
}

export async function getShippingOptions(productId: string) {
  const sku = await adminSku(productId);
  if (!sku) return null;
  return shippingOptions(sku);
}

export async function getShippingRates(
  productId: string,
  variantId: string,
  origin: string,
  destination: string,
  quantity = 1,
) {
  const sku = await adminSku(productId);
  if (
    !sku ||
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    !shippingCountries.some((country) => country.code === destination)
  )
    return null;
  const variant = (await shippingOptions(sku)).find(
    (item) => item.id === variantId,
  );
  if (!variant?.warehouses.some((area) => area.code === origin)) return null;
  if (quantity === 1) return freight(variant.id, origin, destination);
  if (
    !variant.warehouses.some(
      (area) => area.code === origin && area.stock >= quantity,
    )
  )
    return [];
  return freight(variant.id, origin, destination, quantity);
}

export async function getDestinations(
  productId: string,
  variantId: string,
  origin: string,
  method: string,
) {
  const sku = await adminSku(productId);
  if (!sku || typeof method !== "string" || !method || method.length > 200)
    return null;
  const variant = (await shippingOptions(sku)).find(
    (item) => item.id === variantId,
  );
  if (!variant?.warehouses.some((area) => area.code === origin)) return null;
  return destinations(variant.sku, origin, method);
}

export async function customerRates(input: unknown) {
  const { productId, variation, qty, country } = z
    .object({
      productId: z.uuid(),
      variation: z.string().max(500).optional(),
      qty: z.number().int().positive(),
      country: z.string().length(2),
    })
    .parse(input);
  return availableRates({ productId, variation, qty }, country);
}
