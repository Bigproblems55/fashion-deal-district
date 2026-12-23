import { z } from 'zod';
import type { ShippingRate } from './shipping-rates';

const hertwillShippingPrice = z.object({
  origin_iso_code: z.string().length(2),
  dest_iso_code: z.string().length(2),
  price: z.number().nonnegative().nullable(),
  delivery_days: z.union([z.string(), z.number()]).nullable().optional(),
});

const hertwillBrandShipping = z.object({
  id: z.union([z.string(), z.number()]),
  per_item: z.boolean().default(false),
  shipping_prices: z.array(hertwillShippingPrice),
});

const hertwillResponse = z.object({
  data: z.array(hertwillBrandShipping),
});

const hertwillSpecifications = z.object({
  hertwill: z.object({
    brand: z.object({ id: z.union([z.string(), z.number()]) }),
  }).passthrough(),
}).passthrough();

const cache = new Map<string, { until: number; data: Promise<ShippingRate[]> }>();

function hertwillApiKey() {
  return Object.values(process.env).find(value => /^hw_live_[A-Za-z0-9_-]+$/.test(value ?? ''));
}

async function fetchBrandRates(brandId: string, country: string, qty: number) {
  const key = hertwillApiKey();
  if (!key) throw Error('Shipping is unavailable.');

  const response = await fetch(
    `https://api.hertwill.com/v1/brands/${encodeURIComponent(brandId)}/shipping-price-lists`,
    {
      headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' },
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    },
  );
  if (!response.ok) throw Error('Shipping is unavailable.');

  const parsed = hertwillResponse.safeParse(await response.json());
  if (!parsed.success) throw Error('Shipping returned an invalid rate list.');
  const brand = parsed.data.data[0];
  const rate = brand?.shipping_prices.find(item => item.dest_iso_code === country);
  if (!rate || rate.price === null) throw Error('This product does not ship to the selected country.');

  const cents = Math.round(rate.price * 100) * (brand.per_item ? qty : 1);
  return [{
    method: 'Hertwill shipping',
    origin: rate.origin_iso_code,
    country,
    days: rate.delivery_days == null ? '' : String(rate.delivery_days),
    cents,
  } satisfies ShippingRate];
}

export function isHertwillProduct(specifications: unknown) {
  return hertwillSpecifications.safeParse(specifications).success;
}

export function hertwillRates(specifications: unknown, country: string, qty: number) {
  const parsed = hertwillSpecifications.safeParse(specifications);
  if (!parsed.success) return null;

  const brandId = String(parsed.data.hertwill.brand.id);
  const key = `${brandId}:${country}:${qty}`;
  const cached = cache.get(key);
  if (cached && cached.until > Date.now()) return cached.data;

  const data = fetchBrandRates(brandId, country, qty).catch(error => {
    cache.delete(key);
    throw error;
  });
  cache.set(key, { until: Date.now() + 300000, data });
  return data;
}
