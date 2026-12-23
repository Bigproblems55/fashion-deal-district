import 'server-only';
import { unstable_cache } from 'next/cache';
import { productStyles } from './product-styles';
import { supplierImages } from './product-specifications';
import { z } from 'zod';
import { setTimeout as wait } from 'node:timers/promises';

const root = 'https://developers.cjdropshipping.com/api2.0/v1/';
let token = '';
let expires = 0;
let queue = Promise.resolve();
let nextRequest = 0;

async function request(path: string, body?: object, access?: string) {
  for (let attempt = 0; attempt < 2; attempt++) {
    await wait(Math.max(0, nextRequest - Date.now()));
    nextRequest = Date.now() + 1200;
    const response = await fetch(root + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(access && { 'CJ-Access-Token': access }),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12000),
      cache: 'no-store',
    });
    const json = await response.json();
    if (json.code === 1600200 && !attempt) continue;
    if (!response.ok || json.code !== 200 || json.result === false) {
      if (response.status === 401 || json.code === 1600001) expires = 0;
      throw new Error('CJ shipping request failed');
    }
    return json.data as unknown;
  }
  throw new Error('CJ rate limit');
}

// Serialize calls for the supplier account's one-request-per-second limit.
function cj(path: string, body?: object) {
  const task = queue.then(async () => {
    if (Date.now() >= expires) {
      const apiKey = process.env.CJ_API_KEY;
      if (!apiKey) throw new Error('Missing CJ configuration');
      const auth = z
        .object({ accessToken: z.string().min(1) })
        .parse(await request('authentication/getAccessToken', { apiKey }));
      token = auth.accessToken;
      expires = Date.now() + 24 * 60 * 60 * 1000;
    }
    return request(path, body, token);
  });
  queue = task.then(
    () => undefined,
    () => undefined,
  );
  return task;
}

const productSchema = z.object({
  pid: z.string(),
  productSku: z.string(),
  variants: z.array(
    z.object({
      vid: z.string(),
      variantKey: z.string().nullish(),
      variantSku: z.string(),
      variantWeight: z.coerce.number().nullish(),
    }),
  ),
});
const inventorySchema = z.object({
  inventories: z.array(
    z.object({ countryCode: z.string(), areaEn: z.string().nullish() }),
  ),
  variantInventories: z
    .array(
      z.object({
        vid: z.string(),
        inventory: z
          .array(
            z.object({
              countryCode: z.string(),
              totalInventory: z.coerce.number(),
            }),
          )
          .nullish(),
      }),
    )
    .nullish(),
});

async function fetchOptions(sku: string) {
  const product = productSchema.parse(
    await cj('product/query?productSku=' + encodeURIComponent(sku)),
  );
  if (product.productSku !== sku) throw new Error('Supplier SKU mismatch');
  const stock = inventorySchema.parse(
    await cj(
      'product/stock/getInventoryByPid?pid=' + encodeURIComponent(product.pid),
    ),
  );
  return product.variants.map((variant) => {
    const inventory =
      stock.variantInventories?.find((item) => item.vid === variant.vid)
        ?.inventory ?? [];
    return {
      id: variant.vid,
      sku: variant.variantSku,
      label: variant.variantKey?.trim() || variant.variantSku,
      grams: variant.variantWeight,
      warehouses: inventory
        .filter((item) => item.totalInventory > 0)
        .map((item) => ({
          code: item.countryCode,
          name:
            stock.inventories.find(
              (area) => area.countryCode === item.countryCode,
            )?.areaEn || item.countryCode,
          stock: item.totalInventory,
        })),
    };
  });
}

export type ShippingVariant = Awaited<ReturnType<typeof fetchOptions>>[number];
const options = new Map<
  string,
  { until: number; data: Promise<ShippingVariant[]> }
>();
export function shippingOptions(sku: string) {
  const cached = options.get(sku);
  if (cached && cached.until > Date.now()) return cached.data;
  const data = fetchOptions(sku).catch((error) => {
    options.delete(sku);
    throw error;
  });
  options.set(sku, { until: Date.now() + 300000, data });
  return data;
}

const rates = z.array(
  z.object({
    logisticName: z.string(),
    logisticPrice: z.number().nonnegative(),
    logisticAging: z.string().nullish(),
  }),
);

export async function freight(
  vid: string,
  origin: string,
  destination: string,
  quantity = 1,
) {
  const result = await cj('logistic/freightCalculate', {
    startCountryCode: origin,
    endCountryCode: destination,
    products: [{ vid, quantity }],
  });
  return rates.parse(result).sort((a, b) => a.logisticPrice - b.logisticPrice);
}

export async function destinations(
  sku: string,
  origin: string,
  method: string,
) {
  const data = await cj('logistic/getReachableCountry', {
    sku,
    startCountryCode: origin,
    logisticsName: method,
  });
  return z
    .array(z.object({ countryName: z.string() }))
    .parse(data)
    .map((item) => item.countryName)
    .sort();
}

// Share authentication and request pacing with shipping. Cache only public URLs.
export const getSupplierGallery = unstable_cache(async (sku: string, main: string) => {
  const data = z.object({
    productSku: z.string(),
    bigImage: z.string().nullish(),
    productImageSet: z.array(z.string()).nullish(),
    description: z.string().nullish(),
    productKeyEn: z.string().nullish(),
    variants: z.array(z.object({ variantImage: z.string().nullish(), variantKey: z.string().nullish() })).nullish(),
  }).parse(await cj('product/query?productSku=' + encodeURIComponent(sku)));
  if (data.productSku !== sku) throw Error('Supplier SKU mismatch');
  const images = supplierImages(data);
  // Some imported Alibaba paths return a one-pixel GIF with a 404.
  // Keep their order options even when the supplier photo has expired.
  const missing = new Set<string>();
  const candidates = images.filter(src => src.startsWith('https://cbu01.alicdn.com/img/ibank/'));
  await Promise.all(candidates.map(async src => {
    try {
      const response = await fetch(src, {
        method: 'HEAD', redirect: 'error', signal: AbortSignal.timeout(4000), cache: 'no-store',
      });
      if (!response.ok || response.headers.get('content-type') === 'image/gif') missing.add(src);
    } catch {
      missing.add(src);
    }
  }));
  const styles = productStyles(main, images, data).map(style =>
    missing.has(style.image) ? { ...style, photoUnavailable: true } : style);
  return { images: images.filter(src => !missing.has(src)), styles };
}, ['product-gallery-styles-v3'], { revalidate: 86400 });
