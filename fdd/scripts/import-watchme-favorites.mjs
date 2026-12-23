import 'dotenv/config';

import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import pg from 'pg';
import { copyRows, productSlug, legacyProductSlug } from './watchme-copy.mjs';

const { Client } = pg;
const sourceArgument = process.argv.slice(2).find((argument) => !argument.startsWith('--'));
const sourcePath = path.resolve(sourceArgument || 'watchmedbproductbackup.sql');
const dryRun = process.argv.includes('--dry-run');

function chunks(items, size) {
  const result = [];
  for (let index = 0; index < items.length; index += size) result.push(items.slice(index, index + size));
  return result;
}

const sql = await readFile(sourcePath, 'utf8');
const favorites = copyRows(sql, '"Favorite"')
  .filter(([, , store]) => store === 'sparkle-and-shine');
const products = new Map(copyRows(sql, '"Product"').map((row) => [row[0], row]));
const missingFavoriteIds = favorites.map(([productId]) => productId).filter((productId) => !products.has(productId));
const importedAt = new Date();
const candidates = favorites.flatMap(([sourceId]) => {
  const row = products.get(sourceId);
  if (!row) return [];
  const [, sku, name, imageUrl, price, category, , description, inventory, , , , active] = row;
  return [{
    id: randomUUID(),
    supplierSku: sku || null,
    name,
    slug: productSlug(name, sourceId),
    legacySlug: legacyProductSlug(name, sourceId),
    category: category || 'Uncategorized',
    images: [imageUrl || '/images/screen.png'],
    brand: process.env.NEXT_PUBLIC_APP_NAME || 'Sole Shoe Footwear',
    description: description || `${name}. Sole Shoe Footwear catalog favorite.`,
    stock: active === 't' ? Math.max(0, Number.parseInt(inventory || '0', 10) || 0) : 0,
    price: Math.max(0, Number.parseFloat(price || '0') || 0).toFixed(2),
    createdAt: importedAt,
  }];
});

const client = new Client({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
await client.connect();

try {
  const candidateSlugs = candidates.flatMap(({ slug, legacySlug }) => [slug, legacySlug]);
  const existingResult = await client.query('SELECT slug FROM public."Product" WHERE slug = ANY($1::text[])', [candidateSlugs]);
  const existingSlugs = new Set(existingResult.rows.map(({ slug }) => slug));
  const existing = candidates.filter(({ slug, legacySlug }) => existingSlugs.has(slug) || existingSlugs.has(legacySlug));
  const toInsert = candidates.filter(({ slug, legacySlug }) => !existingSlugs.has(slug) && !existingSlugs.has(legacySlug));

  console.log(JSON.stringify({
    sourceFavorites: favorites.length,
    matchedProducts: candidates.length,
    missingFavoriteProducts: missingFavoriteIds.length,
    alreadyImported: existing.length,
    readyToInsert: toInsert.length,
    importedAt: importedAt.toISOString(),
    dryRun,
  }, null, 2));

  if (dryRun || (toInsert.length === 0 && existing.length === 0)) process.exitCode = 0;
  else {
    await client.query('BEGIN');
    for (const product of existing) {
      const existingSlug = existingSlugs.has(product.slug) ? product.slug : product.legacySlug;
      await client.query(
        'UPDATE public."Product" SET "supplierSku" = $1, "originalPrice" = $2 WHERE slug = $3',
        [product.supplierSku, product.price, existingSlug],
      );
    }
    for (const batch of chunks(toInsert, 50)) {
      const values = [];
      const placeholders = batch.map((product, rowIndex) => {
        values.push(product.id, product.name, product.slug, product.supplierSku, product.category, product.images, product.brand, product.description, product.stock, product.price, product.price, product.createdAt);
        return `(${Array.from({ length: 12 }, (_, columnIndex) => `$${rowIndex * 12 + columnIndex + 1}`).join(', ')})`;
      });
      await client.query(
        `INSERT INTO public."Product" (id, name, slug, "supplierSku", category, images, brand, description, stock, price, "originalPrice", "createdAt") VALUES ${placeholders.join(', ')} ON CONFLICT (slug) DO NOTHING`,
        values,
      );
    }
    await client.query('COMMIT');
    console.log(`Updated ${existing.length} existing products and inserted ${toInsert.length} Sole Shoe Footwear favorites.`);
  }
} catch (error) {
  await client.query('ROLLBACK').catch(() => undefined);
  throw error;
} finally {
  await client.end();
}
