const { connectCatalog } = await import(process.cwd()+'/scripts/eprolo-image-db.mjs');
const db = await connectCatalog();
const { rows } = await db.query(`SELECT id, description FROM "Product" WHERE specifications::jsonb ? 'eprolo' AND description ~ '(aliyuncs|alicdn)'`);
for (const r of rows) { const m = r.description.match(/.{0,80}(aliyuncs|alicdn).{0,40}/gs); console.log(r.id, m?.slice(0,2)); }
await db.end();
