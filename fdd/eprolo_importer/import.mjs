#!/usr/bin/env node
// Import N products matching a keyword from the EPROLO catalog.
// Every product image (gallery + description) is re-hosted in the R2 images bucket
// before the product row is written, so imported products never point at EPROLO's CDN.
//
//   npm run eprolo:import -- "running shoes" 10
//   npm run eprolo:import -- --keyword sneakers --count 25 --category 20 --markup 40
//   npm run eprolo:import -- sandals 5 --dry-run
//   npm run eprolo:import -- sneakers 10 --subcategory 63
//
// Options:
//   --keyword, -k        words that must all appear in the product title (case-insensitive)
//   --count, -n          how many new products to import
//   --category, -c       EPROLO category id to scan (20 = shoes); filters server-side and is much faster
//   --subcategory, -s    EPROLO subcategory id to scan (63 = sneakers/casual shoes, 64 = boots/slippers/heels); fastest
//   --store-category     category saved in the store (default: "Shoes" for EPROLO shoe subcategories 63/64, else "Other")
//   --markup             percent added to EPROLO cost for the store price (default 0, same as earlier imports)
//   --max-pages          stop scanning after this many catalog pages of 20 (default: whole catalog)
//   --start-page         catalog page to start from (default 0)
//   --dry-run            list matches without uploading images or writing to the database
import { createHash } from 'node:crypto';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';

const root = fileURLToPath(new URL('..', import.meta.url));
config({ path: root + '.env', quiet: true });
// The shared helpers read process.env at load time, so they are imported after .env is loaded.
const { storeImages } = await import('../scripts/eprolo-images.mjs');
const { connectCatalog } = await import('../scripts/eprolo-image-db.mjs');
const { default: slugify } = await import('slugify');

const PAGE_SIZE = 20; // Keep supplier response times manageable.
const usage = 'Usage: npm run eprolo:import -- "<keyword>" <count | first-last | first -last> [-20 | --category 20] [--subcategory 63] [--markup 40] [--dry-run]';

// A range addresses matching products, not the individual photos in each gallery.
const args = process.argv.slice(2);
// Normalize "11-13 -20" to the existing range syntax plus a category filter.
const compactRange = /^(\d+)-(\d+)$/.exec(args[1]);
if (compactRange && !args[0].startsWith('-')) {
  if (/^-\d+$/.test(args[2])) args.splice(2, 1, '--category', args[2].slice(1));
  args.splice(1, 1, compactRange[1], '-' + compactRange[2]);
}
let range;
if (args[0] && !args[0].startsWith('-') && /^\d+$/.test(args[1]) && /^-\d+$/.test(args[2])) {
  const first = Number(args[1]);
  const last = Number(args[2].slice(1));
  if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || first < 1 || last < first)
    fail('Use an inclusive range such as 11 -20, with 1 <= first <= last.');
  range = { first, last };
  args.splice(1, 2, String(last - first + 1));
}
const { values: opt, positionals } = parseArgs({
  args,
  allowPositionals: true,
  options: {
    keyword: { type: 'string', short: 'k' },
    count: { type: 'string', short: 'n' },
    category: { type: 'string', short: 'c' },
    subcategory: { type: 'string', short: 's' },
    'store-category': { type: 'string' },
    markup: { type: 'string', default: '0' },
    'max-pages': { type: 'string' },
    'start-page': { type: 'string', default: '0' },
    'dry-run': { type: 'boolean', default: false },
    help: { type: 'boolean', short: 'h' },
  },
});
if (opt.help) { console.log(usage); process.exit(0); }

const keyword = (opt.keyword ?? positionals[0] ?? '').trim();
const count = Number(opt.count ?? (opt.keyword ? positionals[0] : positionals[1]));
const markup = Number(opt.markup);
const maxPages = opt['max-pages'] === undefined ? Infinity : Number(opt['max-pages']);
const startPage = Number(opt['start-page']);
const category = opt.category?.replace(/,/g, '').trim();
const subcategory = opt.subcategory?.replace(/,/g, '').trim();
if (range && (opt.count !== undefined || opt.keyword !== undefined || startPage !== 0)) fail('Use a positional keyword and start at catalog page 0 for numbered ranges.');
if (!keyword || !Number.isSafeInteger(count) || count < 1) fail(usage);
if (!Number.isFinite(markup) || markup < 0) fail('--markup must be a percent >= 0');
if (!(maxPages >= 1) || !Number.isSafeInteger(startPage) || startPage < 0) fail('--max-pages / --start-page must be whole numbers');
if (category !== undefined && !/^\d+$/.test(category)) fail('--category must be a numeric EPROLO category id, e.g. 20');
if (subcategory !== undefined && !/^\d+$/.test(subcategory)) fail('--subcategory must be a numeric EPROLO subcategory id, e.g. 63');

const apiKey = process.env.apiKey;
const secret = process.env.EPROLO_API_SECRET || process.env.eprolo_api_secret;
if (!apiKey || !secret) fail('Missing EPROLO credentials (apiKey / EPROLO_API_SECRET) in .env');
if (!opt['dry-run'] && !['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET_NAME', 'R2_PUBLIC_URL'].every(k => process.env[k]))
  fail('Missing R2 bucket configuration in .env');

function fail(message) { console.error(message); process.exit(1); }

// Every word must appear in the title; a word matches at a word start, so "sneaker" also finds "sneakers".
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const terms = keyword.toLowerCase().split(/\s+/).filter(Boolean).map(w => new RegExp('(?:^|[^\\p{L}\\p{N}])' + escape(w), 'iu'));
const matches = title => terms.every(t => t.test(title));

async function catalogPage(index) {
  for (let attempt = 1; ; attempt++) {
    const timestamp = String(Date.now());
    const sign = createHash('md5').update(apiKey + timestamp + secret).digest('hex');
    const url = new URL('https://openapi.eprolo.com/eprolo_product_list.html');
    url.search = new URLSearchParams({ timestamp, sign, page_size: String(PAGE_SIZE), page_index: String(index), ...(category && { wareTypeId: category }), ...(subcategory && { wareTypeTwoId: subcategory }) });
    try {
      const response = await fetch(url, { headers: { apiKey }, redirect: 'error', signal: AbortSignal.timeout(180_000) });
      const body = await response.json();
      if (response.ok && String(body.code) === '-1' && body.msg === 'No data') return [];
      if (!response.ok || String(body.code) !== '0' || !Array.isArray(body.data)) throw Error(`HTTP ${response.status}: ${body.msg ?? 'bad response'}`);
      return body.data;
    } catch (error) {
      if (attempt >= 4) throw Error(`EPROLO catalog page ${index} failed: ${error.message}`);
      console.warn(`  page ${index} attempt ${attempt} failed (${error.message}); retrying`);
      await new Promise(r => setTimeout(r, 5000 * attempt));
    }
  }
}

// EPROLO subcategories under category 20 that are actual footwear (the rest are bags, wallets, etc.).
const SHOE_SUBCATEGORIES = new Set(['63', '64']);
const subcategoryIds = p => String(p.wareTypeTwoId ?? '').split(',').filter(Boolean);
const money = n => (Math.ceil(n * 100 - 1e-6) / 100).toFixed(2);

// Validates the EPROLO record and turns it into store columns. Throws with a reason when unusable.
function toProduct(p) {
  const variants = (p.variantlist ?? []).slice().sort((a, b) => a.position - b.position);
  if (!p.id || !String(p.title ?? '').trim()) throw Error('missing id or title');
  if (!variants.length) throw Error('no variants');
  for (const v of variants) {
    if (!v.sku || !v.id || !String(v.title ?? '').trim()) throw Error('variant missing sku/id/title');
    if (!/^\d+(\.\d+)?$/.test(String(v.cost)) || !(Number(v.cost) > 0)) throw Error('variant has no valid cost');
    const qty = Number(v.inventory_quantity);
    if (!Number.isSafeInteger(qty) || qty < 0) throw Error('variant has invalid stock');
  }
  const stock = variants.reduce((n, v) => n + Number(v.inventory_quantity), 0);
  if (!stock) throw Error('out of stock');
  // One store price covers every variant, so price from the most expensive variant to never sell below cost.
  const cost = Math.max(...variants.map(v => Number(v.cost)));
  const price = money(cost * (1 + markup / 100));
  const title = p.title.trim();
  return {
    title, variants, stock, price, cost: money(cost),
    slug: slugify(title, { lower: true, strict: true }).slice(0, 120).replace(/-+$/, '') + '-eprolo-' + p.id,
    category: opt['store-category'] ?? (subcategoryIds(p).some(id => SHOE_SUBCATEGORIES.has(id)) ? 'Shoes' : 'Other'),
  };
}

// Existing EPROLO rows may come from the Import List, whose product ids differ from catalog ids
// for the same item, so duplicates are detected by catalog id and by variant SKU.
// Supplier requests and image uploads can take minutes. Never leave a database
// connection open while waiting for either service.
async function catalogQuery(sql, params) {
  const db = await connectCatalog();
  try {
    return await db.query(sql, params);
  } finally {
    await db.end();
  }
}
const existing = new Set();
const existingSkus = new Set();
{
  const { rows } = await catalogQuery(`SELECT specifications->'eprolo'->>'id' AS id, specifications->'eprolo'->>'catalogId' AS "catalogId",
    "supplierSku", variants FROM "Product" WHERE specifications::jsonb ? 'eprolo'`);
  for (const r of rows) {
    [r.id, r.catalogId].filter(Boolean).forEach(id => existing.add(String(id)));
    if (r.supplierSku) existingSkus.add(r.supplierSku);
    for (const v of Array.isArray(r.variants) ? r.variants : []) if (v?.sku) existingSkus.add(String(v.sku));
  }
}
const alreadyInStore = p => existing.has(String(p.id)) || (p.variantlist ?? []).some(v => v?.sku && existingSkus.has(String(v.sku)));

const scope = [category && `category ${category}`, subcategory && `subcategory ${subcategory}`].filter(Boolean).join(', ');
console.log(`Searching EPROLO for "${keyword}"${scope ? ` in ${scope}` : ''}; importing ${count}${opt['dry-run'] ? ' (dry run)' : ''}.`);
if (!scope) console.log('Tip: add --subcategory 63 (sneakers) or 64 (boots/slippers/heels); the full catalog is large and slow to page through.');

const imported = [];
const skipped = [];
const seen = new Set();
let scanned = 0;
let page = startPage;
let lastPage = startPage - 1;
let reachedEnd = false;
let scanError = null;
scan: for (let pages = 0; pages < maxPages; pages++, page++) {
  let data;
  try { data = await catalogPage(page); } catch (error) { scanError = error; break; }
  lastPage = page;
  scanned += data.length;
  const hits = [];
  for (const p of data) {
    const id = String(p.id);
    if (seen.has(id) || !matches(String(p.title ?? ''))) continue;
    seen.add(id);
    if (!range || seen.size >= range.first) hits.push(p);
    if (range && seen.size === range.last) break;
  }
  console.log(`page ${page}: ${data.length} products, ${hits.length} match  (scanned ${scanned}, imported ${imported.length}/${count})`);
  for (const p of hits) {
    const id = String(p.id);
    if (alreadyInStore(p)) { skipped.push([id, 'already in store']); continue; }
    let product;
    try { product = toProduct(p); } catch (error) { skipped.push([id, error.message]); continue; }

    if (opt['dry-run']) {
      imported.push(id);
      console.log(`  would import ${id}  $${product.price}  stock ${product.stock}  ${product.title}`);
    } else {
      try {
        // Uploads every gallery and description image to R2; throws if a gallery image can't be stored.
        const stored = await storeImages([p.imagefirst].filter(Boolean), p.imagelist ?? [], p.body_html || product.title);
        const gallery = (stored.metadata).slice().sort((a, b) => a.position - b.position).map(i => i.src);
        const images = [...new Set([...stored.images, ...gallery].filter(Boolean))];
        if (!images.length) throw Error('no images');
        const bucket = process.env.R2_PUBLIC_URL.replace(/\/$/, '') + '/';
        if (images.some(src => !src.startsWith(bucket))) throw Error('an image was not stored in the bucket');
        // originalPrice is the supplier cost floor used by cart/order checks; price carries the markup.
        const result = await catalogQuery(`INSERT INTO "Product"
          (name,slug,brand,"supplierSku",price,"originalPrice",images,description,category,stock,variants,specifications,"adHidden")
          VALUES ($1,$2,'EPROLO',$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11::jsonb,false)
          ON CONFLICT (slug) DO NOTHING`,
          [product.title, product.slug, product.variants[0].sku, product.price, product.cost, images, stored.description, product.category,
           product.stock, JSON.stringify(product.variants),
           JSON.stringify({ eprolo: { id, catalogId: id, options: p.optionlist, images: stored.metadata, category: p.wareTypeId, subcategory: p.wareTypeTwoId } })]);
        if (!result.rowCount) { skipped.push([id, 'slug already exists']); continue; }
        existing.add(id);
        product.variants.forEach(v => existingSkus.add(String(v.sku)));
        imported.push(id);
        console.log(`  imported ${imported.length}/${count}: ${id}  $${product.price}  ${images.length} images  ${product.title}`);
      } catch (error) {
        skipped.push([id, error.message]);
        console.warn(`  skipped ${id}: ${error.message}`);
        continue;
      }
    }
    if (imported.length >= count) break scan;
  }
  if (range && seen.size >= range.last) break;
  if (data.length < PAGE_SIZE) { reachedEnd = true; console.log('Reached the end of the EPROLO catalog.'); break; }
}


const reasons = Object.entries(skipped.reduce((acc, [, why]) => ({ ...acc, [why]: (acc[why] ?? 0) + 1 }), {}));
console.log(`\n${opt['dry-run'] ? 'Would import' : 'Imported'} ${imported.length} of ${count} requested "${keyword}" products (scanned ${scanned}, last page ${lastPage}).`);
if (reasons.length) console.log('Skipped:', Object.fromEntries(reasons));
if (scanError) {
  console.error(`Stopped early: ${scanError.message}. Resume with --start-page ${lastPage + 1}.`);
  process.exitCode = 1;
} else if (range && seen.size >= range.last) {
  console.log(`Finished matches ${range.first} through ${range.last}; skipped products were not replaced with later matches.`);
} else if (imported.length < count) {
  console.log(reachedEnd
    ? `Only ${imported.length} usable matches exist in ${scope ? `${scope} of ` : ''}the catalog. Try a broader keyword.`
    : `Only ${imported.length} usable matches so far. Continue with --start-page ${lastPage + 1}, or try a broader keyword.`);
  process.exitCode = 2;
}
