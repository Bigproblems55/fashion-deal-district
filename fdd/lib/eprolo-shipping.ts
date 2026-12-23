import { createHash } from "node:crypto";
import { z } from "zod";
import { compareRates, type ShippingRate } from "./shipping-rates";

const id = z.union([z.string().min(1), z.number().int()]).transform(String);
const variants = z.array(z.object({
  productid: id, id, title: z.string().min(1), inventory_quantity: z.coerce.number().int().nonnegative(),
}));

export function eproloVariants(data: unknown) {
  const parsed = variants.safeParse(data);
  return parsed.success ? parsed.data : [];
}

function normalizeVariation(value: string) {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

const quoteResponse = z.object({
  code: z.union([z.literal("0"), z.literal(0)]),
  data: z.object({ variantlist: z.array(z.object({
    id,
    logistics_cost_list: z.array(z.object({ cost_list: z.array(z.object({
      countrycode: z.string(), ship_method: z.string().trim().min(1),
      shiptime: z.string(), cost: z.union([z.number(), z.string().regex(/^\d+(\.\d+)?$/)]),
    })) })),
  })) }),
});

export async function eproloRates(data: unknown, variation: string | undefined, country: string, qty: number) {
  const choices = eproloVariants(data);
  const normalizedVariation = variation ? normalizeVariation(variation) : undefined;
  const variant = choices.find(v => normalizedVariation && normalizeVariation(v.title) === normalizedVariation)
    ?? (!variation ? choices.find(v => v.inventory_quantity >= qty) : undefined);
  if (!variant || qty > variant.inventory_quantity) throw Error("Select an available variation.");
  const apiKey = process.env.apiKey;
  const secret = process.env.EPROLO_API_SECRET || process.env.eprolo_api_secret;
  if (!apiKey || !secret) throw Error("Shipping is unavailable.");
  const timestamp = String(Date.now());
  const sign = createHash("md5").update(apiKey + timestamp + secret).digest("hex");
  const url = new URL("https://openapi.eprolo.com/get_product_shiping_fees.html");
  url.search = new URLSearchParams({ productid:variant.productid, variantId:variant.id, countrycode:country, timestamp, sign }).toString();
  const response = await fetch(url, { headers:{ apiKey }, redirect:"error", cache:"no-store", signal:AbortSignal.timeout(10000) });
  if (!response.ok) throw Error("Shipping is unavailable.");
  const quote = quoteResponse.safeParse(await response.json());
  const groups = quote.success ? quote.data.data.variantlist.find(v => v.id === variant.id)?.logistics_cost_list : undefined;
  const rates: ShippingRate[] = [];
  for (const row of groups?.flatMap(group => group.cost_list) ?? []) {
    const cents = Math.round(Number(row.cost) * 100) * qty;
    if (row.countrycode.trim().toUpperCase() === country && Number.isSafeInteger(cents) && cents >= 0)
      rates.push({ origin:"EP", country, method:row.ship_method, days:row.shiptime.trim(), cents });
  }
  if (!rates.length) throw Error("No shipping options are available for this destination.");
  return rates.sort(compareRates).filter((r,i,all) => all.findIndex(x => x.method === r.method) === i);
}
