#!/usr/bin/env node
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';

const root = fileURLToPath(new URL('..', import.meta.url));
config({ path: root + '.env', quiet: true });
const { connectCatalog } = await import('../scripts/eprolo-image-db.mjs');
const { storeCategory } = await import('./category.mjs');

const db = await connectCatalog();
try {
  const { rows } = await db.query(`SELECT id, name, category, specifications->'hertwill'->'category' AS source_category
    FROM "Product" WHERE specifications::jsonb ? 'hertwill'`);
  const counts = {};
  for (const row of rows) {
    const category = storeCategory({ name: row.name, category: row.source_category });
    if (row.category === category) continue;
    await db.query('UPDATE "Product" SET category = $1 WHERE id = $2::uuid', [category, row.id]);
    counts[`${row.category} -> ${category}`] = (counts[`${row.category} -> ${category}`] ?? 0) + 1;
  }
  console.log({ checked: rows.length, updated: Object.values(counts).reduce((sum, count) => sum + count, 0), changes: counts });
} finally {
  await db.end();
}
