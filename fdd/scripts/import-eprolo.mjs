import 'dotenv/config';
import { createHash } from 'node:crypto';
import { connectCatalog } from './eprolo-image-db.mjs';
import { storeImages } from './eprolo-images.mjs';
import slugify from 'slugify';

const { apiKey } = process.env;
const secret = process.env.eprolo_api_secret || process.env.EPROLO_API_SECRET;
if (!apiKey || !secret) throw Error('Missing EPROLO credentials');
const products = [];
for (let page = 0; ; page++) {
  const timestamp = String(Date.now());
  const sign = createHash('md5').update(apiKey + timestamp + secret).digest('hex');
  const url = new URL('https://openapi.eprolo.com/product_list.html');
  url.search = new URLSearchParams({ timestamp, sign, status: '3', page_size: '200', page_index: String(page) });
  const response = await fetch(url, { headers: { apiKey }, redirect: 'error' });
  const { code, data } = await response.json();
  if (!response.ok || String(code) !== '0' || !Array.isArray(data)) throw Error('Import List request failed');
  for (const p of data) {
    if (products.some(previous => previous.id === p.id)) throw Error('Repeated Import List ID');
    products.push(p);
  }
  if (data.length < 200) break;
}

for (const p of products) {
  const stored = await storeImages([p.imagefirst], p.imagelist, p.body_html || p.title);
  p.imagefirst = stored.images[0];
  p.imagelist = stored.metadata;
  p.body_html = stored.description;
}
const db = await connectCatalog();
let inserted = 0;
try {
  await db.query('BEGIN');
  for (const p of products) {
    const variants = p.variantlist.slice().sort((a,b) => a.position - b.position);
    const cost = String(variants[0]?.cost);
    const images = [...new Set([p.imagefirst, ...p.imagelist.slice().sort((a,b) => a.position - b.position).map(i => i.src)].filter(Boolean))];
    if (!p.id || !p.title || !images.length || !/^\d+(\.\d{1,2})?$/.test(cost) ||
        variants.some(v => !v.sku || Number(v.cost) !== Number(cost) || !Number.isSafeInteger(Number(v.inventory_quantity)) || Number(v.inventory_quantity) < 0))
      throw Error('Incomplete or inconsistent product: ' + p.id);
    const stock = variants.reduce((n,v) => n + Number(v.inventory_quantity), 0);
    const slug = slugify(p.title, { lower: true, strict: true }) + '-eprolo-' + p.id;
    const result = await db.query(`INSERT INTO "Product"
      (name,slug,brand,"supplierSku",price,"originalPrice",images,description,category,stock,variants,specifications,"adHidden")
      VALUES ($1,$2,'EPROLO',$3,$4,$4,$5,$6,'Shoes',$7,$8::jsonb,$9::jsonb,false)
      ON CONFLICT (slug) DO NOTHING`,
      [p.title,slug,variants[0].sku,cost,images,p.body_html || p.title,stock,JSON.stringify(variants),
       JSON.stringify({ eprolo: { id:p.id, options:p.optionlist, images:p.imagelist, category:p.wareTypeId, subcategory:p.wareTypeTwoId } })]);
    inserted += result.rowCount;
    const verified = await db.query(`SELECT id FROM "Product" WHERE slug=$1 AND brand='EPROLO' AND name=$2 AND images=$3
      AND price=$4 AND "originalPrice"=$4 AND variants::jsonb=$5::jsonb AND "supplierSku"=$6`,
      [slug,p.title,images,cost,JSON.stringify(variants),variants[0].sku]);
    if (!verified.rowCount) throw Error('Product verification failed: ' + p.id);
  }
  await db.query('COMMIT');
  console.log({ verified: products.length, inserted });
} catch (error) {
  await db.query('ROLLBACK');
  throw error;
} finally {
  await db.end();
}
