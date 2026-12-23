import 'dotenv/config';

import pg from 'pg';

const { Client } = pg;

function unique(values) {
  return [...new Set(values.filter(Boolean).map((value) => String(value).trim()).filter(Boolean))];
}

function detectColors(specifications, variants) {
  if (!specifications || !Array.isArray(variants)) return [];
  const optionNames = String(specifications.Options || '').split(',').map((value) => value.trim()).filter(Boolean);
  const colorIndex = optionNames.findIndex((option) => /colou?r/i.test(option));
  if (colorIndex < 0) return [];
  return unique(variants.map((variant) => String(variant.options || '').split('-')[colorIndex]));
}

const client = new Client({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
await client.connect();

try {
  const result = await client.query('SELECT id, specifications, variants FROM public."Product" WHERE specifications IS NOT NULL AND variants IS NOT NULL');
  let detected = 0;
  for (const product of result.rows) {
    const colors = detectColors(product.specifications, product.variants);
    if (colors.length === 0) continue;
    const specifications = { ...product.specifications, Colors: colors.join(', ') };
    await client.query(
      'UPDATE public."Product" SET color = $1, specifications = $2::jsonb WHERE id = $3',
      [colors.join(', '), JSON.stringify(specifications), product.id],
    );
    detected += 1;
  }
  console.log(JSON.stringify({ productsChecked: result.rows.length, colorsDetected: detected }));
} finally {
  await client.end();
}
