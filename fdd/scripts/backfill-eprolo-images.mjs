import { connectCatalog } from './eprolo-image-db.mjs';
import { storeImages } from './eprolo-images.mjs';

const db = await connectCatalog();
try {
  const { rows } = await db.query(`SELECT id,images,specifications,description FROM "Product" WHERE specifications::jsonb ? 'eprolo'`);
  const unavailable = new Set();
  let done = 0;
  let failed = 0;
  async function worker() {
    while (rows.length) {
      const p = rows.pop();
      try {
        const stored = await storeImages(p.images, p.specifications.eprolo.images, p.description, { unavailable });
        if (JSON.stringify(stored.images) === JSON.stringify(p.images) && stored.description === p.description && JSON.stringify(stored.metadata) === JSON.stringify(p.specifications.eprolo.images)) { done++; continue; }
        const result = await db.query(`UPDATE "Product" SET images=$2, specifications=jsonb_set(specifications,'{eprolo,images}',$3), description=$4
          WHERE id=$1 AND images=$5 AND specifications->'eprolo'->'images'=$6 AND description=$7`,
          [p.id, stored.images, JSON.stringify(stored.metadata), stored.description, p.images, JSON.stringify(p.specifications.eprolo.images), p.description]);
        if (!result.rowCount) throw Error('Product changed during upload');
        if (++done % 10 === 0) console.log({ done, failed });
      } catch (error) {
        console.error(p.id, error.message);
        failed++;
      }
    }
  }
  await Promise.all(Array.from({ length: 12 }, worker));
  console.log({ done, failed, unavailable: unavailable.size });
  if (failed || unavailable.size) process.exitCode = 1;
} finally { await db.end(); }
