import {
  S3Client,
  ListObjectsV2Command,
  PutObjectCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { jsonRequest, productDetails } from "./cj-details.mjs";
import pg from "pg";
import fs from "node:fs";
const e = process.env,
  Bucket = e.R2_BUCKET_NAME,
  base = e.R2_PUBLIC_URL.replace(/\/$/, "");
const storage = new S3Client({
  region: "auto",
  endpoint: "https://" + e.R2_ACCOUNT_ID + ".r2.cloudflarestorage.com",
  credentials: {
    accessKeyId: e.R2_ACCESS_KEY_ID,
    secretAccessKey: e.R2_SECRET_ACCESS_KEY,
  },
});
const u = new URL(e.DATABASE_URL_UNPOOLED || e.DIRECT_URL || e.DATABASE_URL);
if (
  !u.hostname.startsWith("ep-wispy-band-bfk218xh.") ||
  Bucket !== "fashion-deal-district"
)
  throw Error("Unexpected destination");
u.search = "";
const db = new pg.Pool({
  connectionString: u.href,
  ssl: { servername: u.hostname },
  enableChannelBinding: true,
  connectionTimeoutMillis: 15000,
});
const root = "https://developers.cjdropshipping.com/api2.0/v1";
const tokenFile = ".next/fdd-cj-token";
async function cjToken() {
  if (
    fs.existsSync(tokenFile) &&
    Date.now() - fs.statSync(tokenFile).mtimeMs < 86400000
  )
    return fs.readFileSync(tokenFile, "utf8");
  const { accessToken } = await jsonRequest(
    root + "/authentication/getAccessToken",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ apiKey: e.CJ_API_KEY }),
    },
  );
  fs.writeFileSync(tokenFile, accessToken, { mode: 0o600 });
  return accessToken;
}
const rows = fs
  .readFileSync("../fdd.txt", "utf8")
  .trimEnd()
  .split(/\r?\n/)
  .slice(1)
  .map((line) => {
    const [category, sku, name, price, , pid] = line
      .split("\t")
      .map((x) => x.trim());
    if (
      !category ||
      !name ||
      !/^CJ[\w-]+$/.test(sku) ||
      (price && !(Number(price) > 0))
    )
      throw Error("Invalid row " + sku);
    const slug =
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 90)
        .replace(/-+$/, "") +
      "-" +
      sku.toLowerCase();
    return { sku, category, name, price, pid, slug };
  });
if (new Set(rows.map((x) => x.sku)).size !== rows.length)
  throw Error("Duplicate SKUs");
const cache = ".next/cache/fdd";
fs.mkdirSync(cache, { recursive: true });
async function details(row) {
  const file = cache + "/" + row.sku + ".json";
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file));
  const data = await jsonRequest(
    root + "/product/query?productSku=" + encodeURIComponent(row.sku),
    {
      headers: { "CJ-Access-Token": await cjToken() },
      signal: AbortSignal.timeout(18000),
    },
  );
  if (data?.productSku !== row.sku) throw Error("SKU mismatch");
  const prices = (data.variants || [])
    .map((v) => Number(v.variantSellPrice))
    .filter((p) => p > 0);
  const result = {
    images: productDetails(data).images,
    price: prices.length ? Math.min(...prices) : Number(data.sellPrice),
  };
  fs.writeFileSync(file, JSON.stringify(result));
  return result;
}
import { setTimeout as delay } from "node:timers/promises";
if (process.argv.includes("--collect")) {
  let errors = 0,
    consecutive = 0,
    done = 0;
  for (const row of rows) {
    if (fs.existsSync(cache + "/" + row.sku + ".json")) continue;
    try {
      await details(row);
      consecutive = 0;
      if (++done % 100 === 0) console.log("Catalog images located", done);
    } catch (err) {
      console.log(row.sku, err.message.slice(0, 75));
      errors++;
      if (++consecutive >= 5) break;
    }
    await delay(1100);
  }
  console.log({ done, errors });
}
const pending = "/images/cj-pending.svg";
for (const row of rows.filter((r) => !r.price)) {
  const file = cache + "/" + row.sku + ".json";
  if (fs.existsSync(file)) {
    const { price } = JSON.parse(fs.readFileSync(file));
    if (price > 0) row.price = price.toFixed(2);
  }
}
const priced = rows.filter((r) => Number(r.price) > 0);
if (process.argv.includes("--insert")) {
  const result = await db.query(
    `
 INSERT INTO public."Product" (name,slug,"supplierSku",category,images,brand,description,stock,price,"originalPrice")
 SELECT name,slug,sku,category,ARRAY[$2::text],'CJ Dropshipping',name,0,price,price
 FROM jsonb_to_recordset($1::jsonb) AS input(name text,slug text,sku text,category text,price numeric)
 WHERE NOT EXISTS(SELECT 1 FROM public."Product" p WHERE p."supplierSku"=input.sku)
 ON CONFLICT (slug) DO NOTHING`,
    [JSON.stringify(priced), pending],
  );
  console.log("Added", result.rowCount);
}
async function report() {
  console.log(
    (
      await db.query(
        `SELECT count(*) AS matched,count(distinct "supplierSku") AS skus,count(*) filter(where images[1]=$2) pending,count(*) filter(where price="originalPrice" and price>0) priced FROM public."Product" WHERE "supplierSku"=ANY($1)`,
        [rows.map((r) => r.sku), pending],
      )
    ).rows,
  );
}
import { createHash } from "node:crypto";
import sharp from "sharp";
import { execFileSync } from "node:child_process";
import { HeadBucketCommand } from "@aws-sdk/client-s3";

async function upload(source) {
  const url = new URL(source);
  if (
    ![
      "cf.cjdropshipping.com",
      "oss-cf.cjdropshipping.com",
      "cbu01.alicdn.com",
      "cj-product-center.oss-accelerate.aliyuncs.com",
    ].includes(url.hostname) ||
    url.port ||
    url.username ||
    url.password
  )
    throw Error("Unsupported photo host");
  url.protocol = "https:";
  const key =
    "products/cj/" +
    createHash("sha256").update(url.href).digest("hex") +
    ".webp";
  const ref = { Bucket, Key: key };
  const dest = base + "/" + key;
  let head;
  try {
    head = await storage.send(new HeadObjectCommand(ref));
  } catch (err) {
    if (err.$metadata?.httpStatusCode !== 404) throw err;
    const response = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(120000),
    });
    if (!response.ok) throw Error("CJ photo HTTP " + response.status);
    let bytes = Buffer.from(await response.arrayBuffer());
    // Some CJ files labeled PNG are Windows bitmaps. Decode only those files with Pillow.
    if (bytes.subarray(0, 2).toString() === "BM") {
      bytes = execFileSync(
        "python3",
        [
          "-c",
          `
from PIL import Image
import sys
image = Image.open(sys.stdin.buffer, formats=["BMP"])
if image.width * image.height > 50000000:
    raise ValueError("Oversized BMP")
image.save(sys.stdout.buffer, format="PNG")
`,
        ],
        { input: bytes, maxBuffer: 64 * 1024 * 1024, timeout: 20000 },
      );
    }
    const body = await sharp(bytes, {
      limitInputPixels: 50000000,
    })
      .rotate()
      .webp({ quality: 90 })
      .toBuffer();
    try {
      await storage.send(
        new PutObjectCommand({
          ...ref,
          Body: body,
          IfNoneMatch: "*",
          ContentType: "image/webp",
          CacheControl: "public,max-age=31536000,immutable",
        }),
      );
    } catch (err) {
      if (err.$metadata?.httpStatusCode !== 412) throw err;
    }
    head = await storage.send(new HeadObjectCommand(ref));
  }
  if (!head.ContentLength || head.ContentType !== "image/webp")
    throw Error("Invalid R2 object");
  const check = await fetch(dest, {
    method: "HEAD",
    redirect: "error",
    signal: AbortSignal.timeout(25000),
  });
  if (
    !check.ok ||
    check.headers.get("content-type") !== "image/webp" ||
    check.headers.get("etag") !== head.ETag
  )
    throw Error("Public domain failed R2 verification: " + check.status);
  return dest;
}
if (process.argv.includes("--upload")) {
  if (!base.startsWith("https://")) throw Error("Expected HTTPS image domain");
  await storage.send(new HeadBucketCommand({ Bucket }));
  const { rows: targets } = await db.query(
    'SELECT "supplierSku" sku,slug,images FROM public."Product" WHERE "supplierSku"=ANY($1)',
    [rows.map((r) => r.sku)],
  );
  const expected = new Map(rows.map((r) => [r.sku, r.slug]));
  let updated = 0,
    failed = 0,
    consecutive = 0;
  const queued = new Set();
  let idleSince = Date.now();
  const single = process.argv.includes("--one");
  const retry = process.argv.includes("--retry");
  const batchSize = retry ? 2 : 4;
  const only = new Set(
    process.argv.slice(2).filter((arg) => arg.startsWith("CJ")),
  );
  if (only.size)
    targets.splice(
      0,
      targets.length,
      ...targets.filter((row) => only.has(row.sku)),
    );
  async function worker() {
    for (;;) {
      const target = targets.find(
        (t) =>
          !queued.has(t.sku) && fs.existsSync(cache + "/" + t.sku + ".json"),
      );
      if (!target) {
        if (
          !process.argv.includes("--follow") ||
          queued.size === targets.length ||
          Date.now() - idleSince > 180000
        )
          return;
        await delay(3000);
        continue;
      }
      queued.add(target.sku);
      idleSince = Date.now();
      const file = cache + "/" + target.sku + ".json";
      if (
        target.slug !== expected.get(target.sku) ||
        !fs.existsSync(file) ||
        target.images.some(
          (s) => s !== pending && !s.startsWith(base + "/products/cj/"),
        )
      )
        continue;
      const sources = JSON.parse(fs.readFileSync(file)).images;
      if (
        target.images[0] !== pending &&
        target.images.length === sources.length
      )
        continue;
      const photos = [];
      for (let i = 0; i < sources.length; i += batchSize) {
        const results = await Promise.allSettled(
          sources.slice(i, i + batchSize).map(async (source) => {
            for (let attempt = 0; ; attempt++) {
              try {
                return await upload(source);
              } catch (err) {
                if (attempt === 2 || /Unsupported|404/.test(err.message))
                  throw err;
                await delay(1500 * (attempt + 1));
              }
            }
          }),
        );
        for (const r of results) {
          if (r.status === "fulfilled") {
            photos.push(r.value);
            consecutive = 0;
          } else {
            console.warn(target.sku, r.reason.message.slice(0, 90));
            failed++;
            if (
              !/Unsupported|CJ photo HTTP 404/.test(r.reason.message) &&
              ++consecutive >= 24
            )
              throw Error("Repeated upload failures");
          }
        }
      }
      const images = [
        ...new Set([...photos, ...target.images.filter((s) => s !== pending)]),
      ];
      if (
        !images.length ||
        JSON.stringify(images) === JSON.stringify(target.images)
      )
        continue;
      const result = await db.query(
        'UPDATE public."Product" SET images=$1 WHERE slug=$2 AND "supplierSku"=$3 AND images=$4',
        [images, target.slug, target.sku, target.images],
      );
      updated += result.rowCount;
      if (updated % 50 === 0) console.log({ updated, failed });
      if (single) return;
    }
  }
  await Promise.all(Array.from({ length: single ? 1 : retry ? 2 : 6 }, worker));
  console.log({ updated, failed });
}

if (process.argv.includes("--verify")) {
  const keys = new Set();
  let token;
  do {
    const page = await storage.send(
      new ListObjectsV2Command({
        Bucket,
        Prefix: "products/cj/",
        ContinuationToken: token,
      }),
    );
    for (const obj of page.Contents || [])
      if (obj.Size > 0) keys.add(base + "/" + obj.Key);
    token = page.NextContinuationToken;
  } while (token);
  const { rows: products } = await db.query(
    'SELECT "supplierSku" sku, name, category, price, images, stock FROM public."Product" WHERE "supplierSku"=ANY($1)',
    [rows.map((row) => row.sku)],
  );
  const catalog = new Map(rows.map((row) => [row.sku, row]));
  let urls = 0,
    missingObjects = 0,
    mismatched = 0;
  const unique = new Set(),
    missing = [],
    placeholders = [];
  for (const p of products) {
    const row = catalog.get(p.sku);
    if (
      row.name !== p.name ||
      row.category !== p.category ||
      Number(row.price) !== Number(p.price)
    )
      mismatched++;
    if (p.images[0] === pending) placeholders.push(p.sku);
    for (const img of p.images) {
      if (img === pending) continue;
      unique.add(img);
      urls++;
      if (!keys.has(img)) missingObjects++;
    }
    const path = cache + "/" + p.sku + ".json";
    if (!fs.existsSync(path)) continue;
    for (const source of JSON.parse(fs.readFileSync(path)).images) {
      const url = new URL(source);
      url.protocol = "https:";
      const expected =
        base +
        "/products/cj/" +
        createHash("sha256").update(url.href).digest("hex") +
        ".webp";
      if (!p.images.includes(expected)) missing.push({ sku: p.sku, source });
    }
  }
  fs.writeFileSync(".next/fdd-missing.json", JSON.stringify(missing));
  console.log({
    total: products.length,
    urls,
    unique: unique.size,
    missingObjects,
    mismatched,
    missingPhotos: missing.length,
    placeholderCount: placeholders.length,
    examples: placeholders.slice(0, 5),
  });
}
if (!process.argv.includes("--collect")) await report();
await db.end();
