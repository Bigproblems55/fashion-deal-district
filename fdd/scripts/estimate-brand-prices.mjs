import { connectCatalog } from './eprolo-image-db.mjs';

const dryRun = !process.argv.includes('--apply');
const limitArgument = process.argv.find(argument => argument.startsWith('--limit='));
const limit = limitArgument ? Number.parseInt(limitArgument.slice('--limit='.length), 10) : null;

function endingIn99(value) {
  return Math.max(0.99, Math.ceil(value - 0.99) + 0.99);
}

function estimateBrandPrice(product) {
  const text = String(product.name).toLowerCase().replaceAll('&amp;', '&');
  const cost = Number(product.originalPrice);
  const supplier = product.supplier;

  if (supplier === 'HERTWILL') {
    const minimum = product.category === 'Boots'
      ? 49.99
      : /slipper/.test(text)
        ? 24.99
        : /sandal/.test(text)
          ? 39.99
          : 39.99;
    return endingIn99(Math.max(minimum, cost * 1.55, cost * 1.35));
  }

  const minimum = /baby|child|kid|toddler|infant/.test(text)
    ? 19.99
    : /safety|steel toe|work shoe|puncture|anti-smash|military tactical/.test(text)
      ? 39.99
      : /boot/.test(text)
        ? 44.99
        : /slipper/.test(text)
          ? 19.99
          : /sandal/.test(text)
            ? 24.99
            : /leather|loafer|brogue|heel|dress shoe|ballet/.test(text)
              ? 34.99
              : /sneaker|running|athletic|sports shoe|trainer/.test(text)
                ? 29.99
                : 27.99;
  return endingIn99(Math.max(minimum, cost * 1.35));
}

const db = await connectCatalog();
try {
  const result = await db.query(`
    SELECT id, name, category, "originalPrice", CASE
      WHEN specifications::jsonb ? 'eprolo' THEN 'EPROLO'
      ELSE 'Hertwill'
    END AS supplier
    FROM "Product"
    WHERE specifications::jsonb ?| ARRAY['eprolo', 'hertwill']
    ORDER BY supplier, category, name
    ${limit ? 'LIMIT $1' : ''}
  `, limit ? [limit] : []);

  const estimates = result.rows.map(product => ({
    id: product.id,
    price: estimateBrandPrice(product).toFixed(2),
  }));
  if (!dryRun && estimates.length) {
    const values = estimates.flatMap(({ id, price }) => [id, price]);
    const placeholders = estimates.map((_, index) => `($${index * 2 + 1}::uuid, $${index * 2 + 2}::numeric)`).join(', ');
    await db.query(`
      UPDATE "Product" AS product
      SET "brandPrice" = estimate.price
      FROM (VALUES ${placeholders}) AS estimate(id, price)
      WHERE product.id = estimate.id
    `, values);
  }

  console.log(JSON.stringify({
    processed: result.rows.length,
    applied: !dryRun,
    minimumPrice: estimates.length ? Math.min(...estimates.map(({ price }) => Number(price))).toFixed(2) : null,
    maximumPrice: estimates.length ? Math.max(...estimates.map(({ price }) => Number(price))).toFixed(2) : null,
  }));
} finally {
  await db.end();
}
