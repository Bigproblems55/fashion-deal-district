import { productDetails, jsonRequest, unique } from './cj-details.mjs';
import 'dotenv/config';
import { cjSpecifications } from '../lib/cj-specifications.ts';

import pg from 'pg';

const { Client } = pg;
const API_ROOT = 'https://developers.cjdropshipping.com/api2.0/v1';
const dryRun = process.argv.includes('--dry-run');
const limitArgument = process.argv.find((argument) => argument.startsWith('--limit='));
const limit = limitArgument ? Math.max(1, Number.parseInt(limitArgument.split('=')[1], 10)) : null;
const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

const apiKey = process.env.CJ_API_KEY;
if (!apiKey) throw new Error('CJ_API_KEY is not configured');

const tokenData = await jsonRequest(`${API_ROOT}/authentication/getAccessToken`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ apiKey }),
});
const accessToken = tokenData.accessToken;
const client = new Client({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
await client.connect();

try {
  const query = `SELECT id, "supplierSku", images FROM public."Product" WHERE "supplierSku" IS NOT NULL ORDER BY "createdAt" ASC${limit ? ' LIMIT $1' : ''}`;
  const result = await client.query(query, limit ? [limit] : []);
  let enriched = 0;
  let unavailable = 0;
  let failed = 0;

  for (const [index, product] of result.rows.entries()) {
    try {
      const url = new URL(`${API_ROOT}/product/query`);
      url.searchParams.set('productSku', product.supplierSku);
      const data = await jsonRequest(url, { headers: { 'CJ-Access-Token': accessToken } });
      if (!data || data.productSku !== product.supplierSku) {
        unavailable += 1;
      } else {
        const details = productDetails(data);
        const images = unique([...(product.images || []), ...details.images]);
        if (!dryRun) {
          await client.query(
            'UPDATE public."Product" SET specifications = COALESCE(specifications, \'{}\'::jsonb) || $1::jsonb, variants = $2::jsonb, images = $3, color = $4 WHERE id = $5',
            [JSON.stringify({ ...details.specifications, ...cjSpecifications(data) }), JSON.stringify(details.variants), images, details.colors.join(', ') || 'Unspecified', product.id],
          );
        }
        enriched += 1;
      }
    } catch (error) {
      failed += 1;
      console.error(`Product ${index + 1}/${result.rows.length} (${product.supplierSku}): ${error.message}`);
    }
    if ((index + 1) % 25 === 0 || index + 1 === result.rows.length) {
      console.log(JSON.stringify({ processed: index + 1, total: result.rows.length, enriched, unavailable, failed, dryRun }));
    }
    if (index + 1 < result.rows.length) await delay(1050);
  }
} finally {
  await client.end();
}
