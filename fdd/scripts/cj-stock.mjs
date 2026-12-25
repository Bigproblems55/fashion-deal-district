import pg from "pg";
import fs from "node:fs";
import dotenv from "dotenv";
import { setTimeout as wait } from "node:timers/promises";
const env = dotenv.parse(fs.readFileSync(".env"));
let token,
  next = 0;
async function api(path, body) {
  await wait(Math.max(0, next - Date.now()));
  next = Date.now() + 1350;
  const res = await fetch(
    "https://developers.cjdropshipping.com/api2.0/v1/" + path,
    {
      method: body ? "POST" : "GET",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { "CJ-Access-Token": token } : {}),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(25000),
    },
  );
  const j = await res.json();
  if (!j.result) throw new Error("CJ " + j.code);
  return j.data;
}
if (env.DIRECT_URL && env.DIRECT_URL !== env.DATABASE_URL.replace("-pooler.", "."))
  throw Error("Database mismatch");
const url = new URL(env.DIRECT_URL || env.DATABASE_URL);
url.searchParams.delete("sslmode");
const db = new pg.Pool({
  connectionString: url.href,
  ssl: { servername: url.hostname },
  connectionTimeoutMillis: 15000,
});
const { rows } = await db.query(
  `SELECT id,"supplierSku" sku FROM public."Product" WHERE "supplierSku" LIKE 'CJ%' AND (cardinality($1::text[]) = 0 OR "supplierSku" = ANY($1)) ORDER BY "supplierSku"`,
  [process.argv.slice(2)],
);
console.log("SKUs", rows.length);
if (!rows.length) process.exit(0);
for (let n = 0; !token; n++) {
  try {
    token = (
      await api("authentication/getAccessToken", { apiKey: env.CJ_API_KEY })
    ).accessToken;
  } catch (e) {
    console.log(e.message);
    if (n >= 1 || !e.message.includes("CJ 160000")) throw e;
    await wait(305000);
  }
}
async function inventory(sku) {
  const data = await api(
    "product/stock/queryBySku?sku=" + encodeURIComponent(sku),
  );
  if (!Array.isArray(data) || !data.length) throw Error("missing inventory");
  const stock = data.reduce((sum, item) => {
    const q = item.totalInventoryNum;
    if (!Number.isInteger(q) || q < 0) throw Error("invalid quantity");
    return sum + q;
  }, 0);
  if (stock > 2147483647) throw Error("quantity overflow");
  return stock;
}
let done = 0,
  errors = 0,
  batch = [];
async function flush() {
  if (!batch.length) return;
  const r = await db.query(
    `UPDATE public."Product" p SET stock=x.stock
 FROM jsonb_to_recordset($1) x(id uuid,sku text,stock int)
 WHERE p.id=x.id AND p."supplierSku"=x.sku`,
    [JSON.stringify(batch)],
  );
  done += r.rowCount;
  batch = [];
  console.log(new Date().toISOString(), { done, errors });
}
try {
  for (const [i, row] of rows.entries()) {
    try {
      const stock = await inventory(row.sku).catch(async (error) => {
        if (error.message !== "CJ 1600200") throw error;
        await wait(2200);
        return inventory(row.sku);
      });
      batch.push({ ...row, stock });
      if (i < 2) console.log(row.sku, stock);
    } catch (e) {
      console.log(row.sku, e.message);
      errors++;
      if (errors >= 10 && errors > i / 4) break;
    }
    if (i === 1 || batch.length >= 25) await flush();
  }
  await flush();
  if (done !== rows.length) process.exitCode = 1;
} finally {
  await db.end();
}
