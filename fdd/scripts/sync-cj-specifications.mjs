import pg from "pg";
import fs from "node:fs";
import dotenv from "dotenv";
import { setTimeout as wait } from "node:timers/promises";
const env = dotenv.parse(fs.readFileSync(".env"));
let token,
  next = 0;
async function api(path, body) {
  await wait(Math.max(0, next - Date.now()));
  next = Date.now() + 1150;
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
if (env.DIRECT_URL !== env.DATABASE_URL.replace("-pooler.", "."))
  throw Error("Database mismatch");
const url = new URL(env.DIRECT_URL);
url.searchParams.delete("sslmode");
const db = new pg.Pool({
  connectionString: url.href,
  ssl: { servername: url.hostname },
  connectionTimeoutMillis: 15000,
});
import { cjSpecifications } from "../lib/cj-specifications.ts";
const { rows } =
  await db.query(`SELECT id,"supplierSku" sku, specifications->>'CJ ID' AS pid
 FROM public."Product" WHERE "supplierSku" LIKE 'CJ%'
 AND (specifications IS NULL OR specifications - 'CJ ID' = '{}'::jsonb)
 ORDER BY "supplierSku"`);
const check = await db.query(
  `select count(*) n from public."Product" where images[1] like $1`,
  [env.R2_PUBLIC_URL.replace(/\/$/, "") + "/%"],
);
if (
  +check.rows[0].n < 1700 ||
  env.R2_BUCKET_NAME !== "sole-shoe-footwear-images"
)
  throw Error("Unexpected store");
console.log("Missing specifications:", rows.length);
let batch = [],
  done = 0,
  failed = 0;
async function flush() {
  if (!batch.length) return;
  const result = await db.query(
    `UPDATE public."Product" p SET specifications=x.specs || coalesce(p.specifications,'{}'::jsonb)
 FROM jsonb_to_recordset($1) x(id uuid,sku text,specs jsonb)
 WHERE p.id=x.id AND p."supplierSku"=x.sku`,
    [JSON.stringify(batch)],
  );
  done += result.rowCount;
  batch = [];
  console.log({ done, failed });
}
try {
  if (rows.length)
    token = (
      await api("authentication/getAccessToken", { apiKey: env.CJ_API_KEY })
    ).accessToken;
  for (const row of rows) {
    try {
      let d;
      for (let n = 0; n < 3; n++) {
        try {
          d = await api(
            "product/query?productSku=" + encodeURIComponent(row.sku),
          );
          break;
        } catch (e) {
          if (n === 2 || e.message === "CJ 40300") throw e;
          await wait(2000);
        }
      }
      if (
        d?.productSku !== row.sku ||
        (row.pid && d.pid?.toLowerCase() !== row.pid.toLowerCase())
      )
        throw Error("unmatched");
      const specs = cjSpecifications(d);
      if (!Object.keys(specs).length) throw Error("empty");

      batch.push({ id: row.id, sku: row.sku, specs });
    } catch (e) {
      console.log(row.sku, e.message);
      failed++;
      if (failed >= 10 && failed > done / 3) break;
    }
    if (batch.length >= 25 || (!done && batch.length === 1)) await flush();
  }
  await flush();
  if (done !== rows.length) process.exitCode = 1;
} finally {
  await db.end();
}
