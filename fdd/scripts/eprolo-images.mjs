import 'dotenv/config';
import { createHash } from 'node:crypto';
import { HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import sharp from 'sharp';

const env = process.env;
const bucket = env.R2_BUCKET_NAME;
const base = env.R2_PUBLIC_URL?.replace(/\/$/, '');
const storage = new S3Client({
  region: 'auto',
  endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY },
});
const uploads = new Map();
const imageSrc = /(<img\b[^>]*?\s+src\s*=\s*)(["'])(.*?)\2/gis;

async function upload(source, prefix) {
  if (!base || !bucket) throw Error('Missing R2 configuration');
  const url = new URL((source.startsWith('//') ? 'https:' + source : source).replaceAll('&amp;', '&'));
  if (!/^(?:https?:)$/.test(url.protocol) ||
      !/^(?:shopifyfile\.oss-[a-z0-9-]+\.aliyuncs\.com|(?:ae\d+|cbu\d+)\.alicdn\.com|assets\.hertwill\.com)$/.test(url.hostname))
    throw Error('Unsupported image host: ' + url.hostname);
  url.protocol = 'https:';
  const key = prefix + '/' + createHash('sha256').update(url.href).digest('hex') + '.webp';
  const object = { Bucket: bucket, Key: key };
  try {
    await storage.send(new HeadObjectCommand(object));
  } catch (error) {
    if (error.$metadata?.httpStatusCode !== 404) throw error;
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(35000) });
    if (!response.ok) throw Error('Source HTTP ' + response.status + ': ' + url.href);
    const body = await sharp(Buffer.from(await response.arrayBuffer()), { animated: true }).rotate().webp({ quality: 90 }).toBuffer();
    await storage.send(new PutObjectCommand({ ...object, Body: body, ContentType: 'image/webp', CacheControl: 'public,max-age=31536000,immutable' }));
  }
  return base + '/' + key;
}

export async function storeImages(images, metadata, description, { unavailable, prefix = 'eprolo' } = {}) {
  const required = new Set([...images, ...metadata.map(i => i.src)]);
  const missing = new Set();
  const originals = new Set([...required, ...Array.from(description.matchAll(imageSrc), m => m[3])].filter(Boolean));
  const replacements = new Map();
  for (const source of originals) {
    if (source.startsWith(base + '/')) continue;
    if (!uploads.has(source)) uploads.set(source, upload(source, prefix).catch(error => { uploads.delete(source); throw error; }));
    try {
      replacements.set(source, await uploads.get(source));
    } catch (error) {
      const spacer = source.endsWith('/ueditor/themes/default/images/spacer.gif');
      if (required.has(source) && unavailable && error.message.startsWith('Source HTTP 404:')) {
        unavailable.add(source);
        continue;
      }
      if (required.has(source) || (!spacer && !error.message.startsWith('Source HTTP 404:'))) throw error;
      missing.add(source);
    }
  }
  const resolve = source => replacements.get(source) ?? source;
  return {
    images: images.map(resolve),
    metadata: metadata.map(i => ({ ...i, src: resolve(i.src) })),
    description: description.replace(/<img\b[^>]*>/gis, tag => {
      if (Array.from(tag.matchAll(imageSrc)).some(m => missing.has(m[3]))) return '';
      return tag.replace(imageSrc, (_, prefix, quote, src) => prefix + quote + resolve(src) + quote);
    }),
  };
}
