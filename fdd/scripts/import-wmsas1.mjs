import 'dotenv/config';
import { convert } from 'html-to-text';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import pg from 'pg';
import { copyRows, productSlug } from './watchme-copy.mjs';
import { productDetails, jsonRequest } from './cj-details.mjs';

const sql = await readFile('wmsas1.sql', 'utf8');
const digest = createHash('sha256').update(sql).digest('hex');
const favorites = new Map(
  copyRows(sql, '"Favorite"').filter((row) => row[2] === 'sparkle-and-shine'),
);
const rows = copyRows(sql, '"Product"').filter((row) => favorites.has(row[0]));
if (!favorites.size || rows.length !== favorites.size)
  throw Error('Incomplete favorites');
const cache = '.next/cache/wmsas1';
await mkdir(cache, { recursive: true });
const url = new URL(process.env.DIRECT_URL || process.env.DATABASE_URL);
url.searchParams.delete('sslmode');
const db = new pg.Client({
  connectionString: url.href,
  ssl: { servername: url.hostname },
  connectionTimeoutMillis: 10000,
});
const normalize = (s) => s?.trim().toLowerCase().replace(/\s+/g, ' ');
function selectNew(existing) {
  const seen = new Set();
  const skipped = {};
  const keys = (sku, name, images, suffix) =>
    [
      sku && 'sku:' + normalize(sku),
      'id:' + suffix,
      'name:' + normalize(name),
      ...images.map((img) => 'image:' + img.split('?')[0]),
    ].filter(Boolean);
  for (const p of existing) {
    for (const key of keys(
      p.supplierSku,
      p.name,
      p.images,
      p.slug.split('-').at(-1),
    ))
      seen.add(key);
  }
  const fresh = rows.filter(([id, sku, name, img]) => {
    const ids = keys(sku, name, [img], productSlug(name, id).split('-').at(-1));
    const match = ids.find((k) => seen.has(k))?.split(':')[0];
    if (match) {
      skipped[match] = (skipped[match] || 0) + 1;
      return false;
    }
    ids.forEach((k) => seen.add(k));
    return true;
  });
  console.log({
    existing: existing.length,
    favorites: rows.length,
    skipped,
    fresh: fresh.length,
    missingCost: fresh.filter((r) => !(Number(r[4]) > 0)).length,
  });
  return fresh.filter((r) => Number(r[4]) > 0 && r[12] === 't');
}
const fileFor = (sku) => cache + '/' + encodeURIComponent(sku) + '.json';
async function cached(sku) {
  try {
    return JSON.parse(await readFile(fileFor(sku), 'utf8'));
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
}
async function enrich(products) {
  const root = 'https://developers.cjdropshipping.com/api2.0/v1';
  let nextRequest = 0;
  let token,
    count = 0,
    errors = 0;
  for (const [, sku] of products) {
    if (await cached(sku)) continue;
    if (!token) {
      const auth = await jsonRequest(root + '/authentication/getAccessToken', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: process.env.CJ_API_KEY }),
      });
      token = auth.accessToken;
    }
    for (let attempt = 1; attempt <= 4; attempt++) {
      await delay(Math.max(0, nextRequest - Date.now()));
      nextRequest = Date.now() + 1150;
      try {
        const data = await jsonRequest(
          root + '/product/query?productSku=' + encodeURIComponent(sku),
          {
            headers: { 'CJ-Access-Token': token },
            signal: AbortSignal.timeout(18000),
          },
        );
        if (!data || normalize(data.productSku) !== normalize(sku))
          throw Error('Missing SKU match');
        const details = productDetails(data);

        await writeFile(
          fileFor(sku),
          JSON.stringify({
            ...details,
            description: data.description,
            sellPrice: data.sellPrice,
          }),
        );
        count++;
        if (count % 50 === 0) console.log({ count, errors });
        break;
      } catch (e) {
        console.error(sku, e.message.slice(0, 100));
        if (/^1602002:/.test(e.message)) {
          await writeFile(fileFor(sku), JSON.stringify({ unavailable: true }));
          break;
        }
        if (attempt === 4) throw e;
        errors++;
        await delay(1500 * attempt);
      }
    }
  }
  console.log({ count, errors });
}
function approvedImage(value) {
  if (!value || !URL.canParse(value)) return false;
  const url = new URL(value);
  return (
    url.protocol === 'https:' &&
    !url.username &&
    !url.password &&
    !url.port &&
    (['cf.cjdropshipping.com', 'oss-cf.cjdropshipping.com'].includes(
      url.hostname,
    ) ||
      url.hostname.endsWith('.aliyuncs.com') ||
      url.hostname.endsWith('.ufs.sh'))
  );
}

function prepare(row, details) {
  const [
    id,
    sku,
    name,
    cover,
    price,
    category,
    categoryId,
    description,
    inventory,
    syncedAt,
    createdAt,
    updatedAt,
    active,
    inactiveAt,
    verifiedInactiveAt,
  ] = row;
  if (
    !/^\d+\.\d{2}$/.test(price) ||
    !(Number(price) > 0) ||
    !Number.isSafeInteger(Number(inventory)) ||
    Number(inventory) < 0 ||
    !sku ||
    !category ||
    !name.trim()
  )
    throw Error('Invalid product ' + id);
  const text = convert(description || details.description || '', {
    wordwrap: false,
    selectors: [
      { selector: 'img', format: 'skip' },
      { selector: 'a', options: { ignoreHref: true } },
    ],
  })
    .replace(/[^\S\n]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  const images = [...new Set([cover, ...details.images].filter(approvedImage))];
  const specs = details.specifications;
  if (!images.length || !Object.keys(specs).length)
    throw Error('Missing images or specs for ' + sku);
  const variants = details.variants.map((v) => ({
    ...v,
    image: approvedImage(v.image) ? v.image : null,
  }));
  return {
    source: {
      id,
      sku,
      name,
      imageUrl: cover,
      price,
      category,
      categoryId,
      description,
      inventory,
      syncedAt,
      createdAt,
      updatedAt,
      active: active === 't',
      inactiveAt,
      verifiedInactiveAt,
    },
    favoriteAt: favorites.get(id),
    slug: productSlug(name, id),
    images,
    variants,
    specs,
    color: details.colors.join(', ') || 'Unspecified',
    description:
      text ||
      [
        name.trim(),
        specs.Material && 'Material: ' + specs.Material,
        specs.Colors && 'Colors: ' + specs.Colors,
      ]
        .filter(Boolean)
        .join('\n'),
  };
}

async function plan(candidates) {
  const products = [],
    pending = [],
    unavailable = [];
  for (const row of candidates) {
    const details = await cached(row[1]);
    if (!details) pending.push(row[1]);
    else if (details.unavailable) unavailable.push(row[1]);
    else products.push(prepare(row, details));
  }
  console.log({
    ready: products.length,
    pending: pending.length,
    unavailable,
    images: products.reduce((n, p) => n + p.images.length, 0),
    stocked: products.filter((p) => Number(p.source.inventory) > 0).length,
    withVariants: products.filter((p) => p.variants.length).length,
    sample: products[0]?.slug,
  });
  return { products, pending };
}

// Preserve source timestamps and identifiers separately from storefront UUIDs.
// Never execute dump SQL (it contains DROP TABLE and migration history).
const archiveSql = `
CREATE SCHEMA IF NOT EXISTS wmsas1;
CREATE TABLE IF NOT EXISTS wmsas1."Product" (
  id text PRIMARY KEY, sku text UNIQUE NOT NULL, name text NOT NULL, "imageUrl" text,
  price numeric(12,2) NOT NULL CHECK (price>0), category text, "categoryId" text,
  description text, inventory integer, "syncedAt" timestamp, "createdAt" timestamp,
  "updatedAt" timestamp, active boolean, "inactiveAt" timestamp, "verifiedInactiveAt" timestamp,
  "storefrontId" uuid UNIQUE NOT NULL, "importedAt" timestamptz NOT NULL DEFAULT transaction_timestamp(),
  "sourceSha256" text NOT NULL
);
CREATE TABLE IF NOT EXISTS wmsas1."Favorite" (
  "productId" text PRIMARY KEY REFERENCES wmsas1."Product"(id),
  "createdAt" timestamp NOT NULL, store text NOT NULL CHECK (store='sparkle-and-shine'),
  "importedAt" timestamptz NOT NULL DEFAULT transaction_timestamp()
);`;

const insertSql = `
WITH input AS (
  SELECT * FROM jsonb_to_recordset($1::jsonb)
    AS r(source jsonb, "favoriteAt" timestamp, slug text, images text[], variants jsonb,
         specs jsonb, color text, description text)
), added AS (
  INSERT INTO public."Product" (name,slug,"supplierSku",category,images,brand,description,stock,
    price,"originalPrice","createdAt",specifications,variants,color)
  SELECT trim(source->>'name'),slug,source->>'sku',source->>'category',images,'CJ Dropshipping',
    description,(source->>'inventory')::int,(source->>'price')::numeric,(source->>'price')::numeric,
    clock_timestamp() AT TIME ZONE 'UTC',specs,variants,color FROM input
  RETURNING id, slug
), archived AS (
  INSERT INTO wmsas1."Product" (id,sku,name,"imageUrl",price,category,"categoryId",description,
      inventory,"syncedAt","createdAt","updatedAt",active,"inactiveAt","verifiedInactiveAt","storefrontId","sourceSha256")
  SELECT s.id,s.sku,s.name,s."imageUrl",s.price,s.category,s."categoryId",s.description,
      s.inventory,s."syncedAt",s."createdAt",s."updatedAt",s.active,s."inactiveAt",s."verifiedInactiveAt",a.id,$2
  FROM added a JOIN input i USING(slug)
  CROSS JOIN LATERAL jsonb_populate_record(NULL::wmsas1."Product", i.source) s
  RETURNING id
)
INSERT INTO wmsas1."Favorite" ("productId","createdAt",store)
SELECT a.id,i."favoriteAt",'sparkle-and-shine' FROM archived a JOIN input i ON i.source->>'id'=a.id`;

const catalog = async () =>
  (
    await db.query(
      'SELECT slug,name,"supplierSku",images FROM public."Product"',
    )
  ).rows;
async function insert(products) {
  await db.query('BEGIN');
  try {
    await db.query(
      "SET LOCAL lock_timeout='4s'; SET LOCAL statement_timeout='20s'; SET LOCAL TIME ZONE 'UTC'",
    );
    await db.query(archiveSql);
    await db.query('LOCK TABLE public."Product" IN SHARE ROW EXCLUSIVE MODE');
    const eligible = new Set(selectNew(await catalog()).map((r) => r[0]));
    if (products.some((p) => !eligible.has(p.source.id)))
      throw Error('Catalog changed, rerun duplicate check');
    await db.query(
      'CREATE TEMP TABLE original_rows ON COMMIT DROP AS SELECT id,md5(to_jsonb(p)::text) AS fingerprint FROM public."Product" p',
    );
    for (let i = 0; i < products.length; i += 100) {
      const batch = products.slice(i, i + 100);
      const result = await db.query(insertSql, [JSON.stringify(batch), digest]);
      if (result.rowCount !== batch.length)
        throw Error('Archive count mismatch');
    }
    const {
      rows: [audit],
    } = await db.query(`
      SELECT transaction_timestamp() as uploaded,
        (select count(*)::int from original_rows o LEFT JOIN public."Product" p USING(id)
         where p.id IS NULL OR md5(to_jsonb(p)::text)<>o.fingerprint) as changed,
        (select count(*)::int from public."Product") as total,
        (select count(*)::int from original_rows) as original,
        count(*)::int as verified
      FROM wmsas1."Product" s JOIN public."Product" p ON p.id=s."storefrontId"
      JOIN wmsas1."Favorite" f ON f."productId"=s.id
      WHERE s."importedAt"=transaction_timestamp() AND p.price=s.price AND p."originalPrice"=s.price
        AND p.stock=s.inventory AND p."supplierSku"=s.sku AND cardinality(p.images)>0
        AND p.specifications IS NOT NULL AND p.description<>'' AND p."createdAt">=s."importedAt"`);
    console.log(audit);
    if (
      audit.changed ||
      audit.verified !== products.length ||
      audit.total !== audit.original + products.length
    )
      throw Error('Import verification failed');
    await db.query('COMMIT');
    console.log('Committed', products.length);
  } catch (error) {
    await db.query('ROLLBACK').catch(() => {});
    throw error;
  }
}

if (process.argv.includes('--fetch') && process.argv.includes('--apply'))
  throw Error('Use --fetch and --apply separately');
await db.connect();
let fresh;
try {
  fresh = selectNew(await catalog());
  if (!process.argv.includes('--fetch')) {
    const { products, pending } = await plan(fresh);
    if (process.argv.includes('--apply')) {
      if (pending.length)
        throw Error('Complete --fetch separately before applying');
      if (products.length) await insert(products);
    }
  }
} finally {
  await db.end();
}
if (process.argv.includes('--fetch')) await enrich(fresh);
