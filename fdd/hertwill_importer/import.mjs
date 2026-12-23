#!/usr/bin/env node
// Import products from the Hertwill import list into the local catalog.
// Hertwill prices are EUR; --eur-to-usd can be used when a current conversion
// rate is known. The default of 1 preserves the supplier's numeric price.
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';

const root = fileURLToPath(new URL('..', import.meta.url));
config({ path: root + '.env', quiet: true });
const { storeImages } = await import('../scripts/eprolo-images.mjs');
const { connectCatalog } = await import('../scripts/eprolo-image-db.mjs');
const { storeCategory } = await import('./category.mjs');
const { default: slugify } = await import('slugify');

const { values: opt } = parseArgs({
  args: process.argv.slice(2),
  options: {
    start: { type: 'string' },
    count: { type: 'string', short: 'n' },
    markup: { type: 'string', default: '0' },
    'eur-to-usd': { type: 'string', default: '1' },
    'store-category': { type: 'string', default: 'Shoes' },
    'dry-run': { type: 'boolean', default: false },
    help: { type: 'boolean', short: 'h' },
  },
});
if (opt.help) {
  console.log('Usage: npm run hertwill:import -- [--start 31] [--count 10] [--markup 40] [--eur-to-usd 1.1] [--dry-run]');
  process.exit(0);
}

const start = opt.start === undefined ? 1 : Number(opt.start);
const count = opt.count === undefined ? Infinity : Number(opt.count);
const markup = Number(opt.markup);
const eurToUsd = Number(opt['eur-to-usd']);
if (!Number.isSafeInteger(start) || start < 1) throw Error('--start must be a positive whole number');
if (count !== Infinity && (!(count >= 1) || !Number.isSafeInteger(count))) throw Error('--count must be a positive whole number');
if (!(markup >= 0) || !Number.isFinite(markup)) throw Error('--markup must be a non-negative number');
if (!(eurToUsd > 0) || !Number.isFinite(eurToUsd)) throw Error('--eur-to-usd must be greater than zero');
if (!opt['dry-run'] && !['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET_NAME', 'R2_PUBLIC_URL'].every(k => process.env[k]))
  throw Error('Missing R2 bucket configuration in .env');

const apiKey = Object.values(process.env).find(value => /^hw_live_[A-Za-z0-9_-]+$/.test(value ?? ''));
if (!apiKey) throw Error('Missing Hertwill hw_live_ API key in .env');
const apiRoot = 'https://api.hertwill.com/v1';
const money = value => (Math.ceil(value * 100 - 1e-6) / 100).toFixed(2);
const request = async (path, init = {}) => {
  const response = await fetch(apiRoot + path, {
    ...init,
    headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json', ...init.headers },
    redirect: 'error',
    signal: AbortSignal.timeout(45000),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw Error(`Hertwill ${path} failed (${response.status}): ${body?.error?.message ?? body?.message ?? 'bad response'}`);
  return body?.data;
};

const importList = await request('/import-list?per_page=100&page=1');
if (!Array.isArray(importList)) throw Error('Hertwill import list response did not contain an array');
const selected = importList.slice(start - 1, start - 1 + count);
console.log(`Hertwill import list: ${importList.length} products; processing ${selected.length} products from position ${start}${opt['dry-run'] ? ' (dry run)' : ''}.`);

async function catalogQuery(sql, params) {
  const db = await connectCatalog();
  try { return await db.query(sql, params); } finally { await db.end(); }
}

const existing = new Set();
const existingSkus = new Set();
{
  const { rows } = await catalogQuery(`SELECT specifications->'hertwill'->>'id' AS id, "supplierSku", variants
    FROM "Product" WHERE specifications::jsonb ? 'hertwill'`);
  for (const row of rows) {
    if (row.id) existing.add(String(row.id));
    if (row.supplierSku) existingSkus.add(String(row.supplierSku));
    for (const variant of Array.isArray(row.variants) ? row.variants : []) if (variant?.sku) existingSkus.add(String(variant.sku));
  }
}

const imported = [];
const skipped = [];
for (const listed of selected) {
  const id = String(listed.id ?? '');
  if (!id || existing.has(id) || (listed.sku && existingSkus.has(String(listed.sku)))) {
    skipped.push([id || '?', 'already in store']);
    continue;
  }
  try {
    const product = await request('/products/' + encodeURIComponent(id));
    const sourceVariants = Array.isArray(product?.variations) ? product.variations : [];
    if (!product?.name || !sourceVariants.length) throw Error('missing name or variants');
    const variants = sourceVariants.map(variant => {
      const attributes = Array.isArray(variant.attributes) ? variant.attributes : [];
      const title = attributes.length
        ? attributes.map(attribute => `${attribute.name}: ${attribute.value}`).join(' · ')
        : variant.name || variant.sku;
      const cost = Number(variant.sale_price ?? variant.price ?? product.sale_price ?? product.price);
      const stock = Number(variant.stock ?? 0);
      if (!variant.id || !variant.sku || !(cost > 0) || !Number.isSafeInteger(stock) || stock < 0)
        throw Error('invalid variant price, sku, or stock');
      return {
        productid: id,
        id: String(variant.id),
        sku: String(variant.sku),
        title,
        options: attributes.map(attribute => `${attribute.name}: ${attribute.value}`).join(' · '),
        inventory_quantity: stock,
        cost: money(cost * eurToUsd),
      };
    });
    const available = variants.filter(variant => variant.inventory_quantity > 0);
    if (!available.length) throw Error('out of stock');
    const cost = Math.max(...variants.map(variant => Number(variant.cost)));
    const price = money(cost * (1 + markup / 100));
    const stock = variants.reduce((sum, variant) => sum + variant.inventory_quantity, 0);
    const slug = slugify(product.name, { lower: true, strict: true }).slice(0, 120).replace(/-+$/, '') + '-hertwill-' + id;
    const sourceImages = [...new Set([product.images?.featured, ...(product.images?.gallery ?? [])].filter(Boolean))];
    if (!sourceImages.length) throw Error('no images');
    const description = product.description || product.name;
    if (opt['dry-run']) {
      imported.push(id);
      console.log(`  would import ${id}  €${cost} -> $${price}  stock ${stock}  ${product.name}`);
      continue;
    }
    const stored = await storeImages(sourceImages.slice(0, 1), sourceImages.slice(1).map((src, position) => ({ src, position })), description, { prefix: 'hertwill' });
    const images = [...new Set(stored.images.concat(stored.metadata.map(image => image.src)).filter(Boolean))];
    const bucket = process.env.R2_PUBLIC_URL.replace(/\/$/, '') + '/';
    if (!images.length || images.some(src => !src.startsWith(bucket))) throw Error('image was not stored in the bucket');
    const result = await catalogQuery(`INSERT INTO "Product"
      (name,slug,brand,"supplierSku",price,"originalPrice",images,description,category,stock,variants,specifications,"adHidden")
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb,false)
      ON CONFLICT (slug) DO NOTHING`,
      [product.name, slug, product.brand?.name || 'Hertwill', variants[0].sku, price, cost, images,
       stored.description, storeCategory(product, opt['store-category']), stock, JSON.stringify(variants), JSON.stringify({
         hertwill: { id: Number(id), productId: listed.product_id, slug: product.slug, brand: product.brand, category: product.category,
           images: stored.metadata, currency: 'EUR', eurToUsd, status: listed.status },
       })]);
    if (!result.rowCount) { skipped.push([id, 'slug already exists']); continue; }
    existing.add(id);
    variants.forEach(variant => existingSkus.add(variant.sku));
    imported.push(id);
    console.log(`  imported ${imported.length}/${selected.length}: ${id}  $${price}  ${images.length} images  ${product.name}`);
  } catch (error) {
    skipped.push([id || '?', error.message]);
    console.warn(`  skipped ${id || '?'}: ${error.message}`);
  }
}

console.log(`\n${opt['dry-run'] ? 'Would import' : 'Imported'} ${imported.length} of ${selected.length} Hertwill products.`);
if (skipped.length) console.log('Skipped:', Object.fromEntries(skipped.reduce((map, [, reason]) => map.set(reason, (map.get(reason) ?? 0) + 1), new Map())));
