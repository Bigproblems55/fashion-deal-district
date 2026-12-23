import type { Prisma } from './generated/prisma/client';

export function splitSpecifications(value: Prisma.JsonValue) {
  const entries = value && typeof value === 'object' && !Array.isArray(value)
    ? Object.entries(value) : [];
  const specImages = new Set<string>();
  let cjId: string | undefined;
  const specifications: Record<string, Prisma.JsonValue> = {};
  for (const [key, field] of entries) {
    if (/^cj[\s_-]*(?:product[\s_-]*)?id$/i.test(key.trim())) {
      if (typeof field === 'string' || typeof field === 'number') cjId = String(field);
    } else if (/image|photo|chart|diagram/i.test(key) || typeof field === 'string' && /\.(webp|png|jpe?g|avif)(?:\?|$)/i.test(field)) {
      const values = Array.isArray(field) ? field : [field];
      for (const item of values) {
        if (typeof item !== 'string') continue;
        const src = item.trim();
        if (/^(?:\/images\/|https:\/\/(?:image\.watchmesparkleandshine\.com|images\.watchmesparkleandshine\.com|(?:oss-)?cf\.cjdropshipping\.com|cbu01\.alicdn\.com\/img\/ibank|utfs\.io|[\w.-]+\.ufs\.sh|[\w.-]+\.aliyuncs\.com)\/)[^\s]+\.(?:webp|png|jpe?g|avif)(?:\?\S*)?$/i.test(src)) {
          specImages.add(src);
        } else if (typeof field === 'string') {
          specifications[key] = field;
        }
      }
    } else if (field !== undefined) {
      specifications[key] = field;
    }
  }
  return { cjId, specifications, specImages: [...specImages] };
}

export function publicSpecifications(value: Prisma.JsonValue) {
  const { specifications } = splitSpecifications(value);
  const result: Record<string, string> = {};

  for (const [key, field] of Object.entries(specifications)) {
    if (typeof field === 'string' || typeof field === 'number' || typeof field === 'boolean') {
      result[key] = String(field);
    }
  }

  const hertwill = specifications.hertwill;
  if (hertwill && typeof hertwill === 'object' && !Array.isArray(hertwill)) {
    const data = hertwill as Record<string, unknown>;
    const brand = data.brand && typeof data.brand === 'object' && !Array.isArray(data.brand)
      ? data.brand as Record<string, unknown>
      : undefined;
    const category = data.category && typeof data.category === 'object' && !Array.isArray(data.category)
      ? data.category as Record<string, unknown>
      : undefined;

    result.Supplier = 'Hertwill';
    if (typeof brand?.name === 'string') result.Brand = brand.name;
    if (typeof category?.name === 'string') result['Supplier Category'] = category.name;
    if (typeof brand?.shipping_origin_iso_code === 'string') result['Shipping Origin'] = brand.shipping_origin_iso_code;
    if (typeof data.currency === 'string') result.Currency = data.currency;
    if (typeof data.id === 'string' || typeof data.id === 'number') result['Supplier Product ID'] = String(data.id);
  }

  return result;
}

export function plainSupplierText(value: string) {
  return value
    .replace(/<\/?(?:script|style)\b[^>]*>[\s\S]*?<\/(?:script|style)>/gi, '')
    .replace(/<br\s*\/?>|<\/(?:p|div|li|h[1-6])\s*>/gi, '\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function supplierImages(data: {
  bigImage?: string | null;
  productImageSet?: string[] | null;
  description?: string | null;
  variants?: { variantImage?: string | null }[] | null;
}) {
  // Extract URLs only. Never render the supplier's HTML.
  const details = Array.from((data.description ?? '').matchAll(/<img\b[^>]*?\ssrc\s*=\s*["']([^"']+)["']/gi),
    match => match[1].replaceAll('&amp;', '&'));
  const urls = [
    ...data.productImageSet ?? [],
    ...details,
    ...(data.variants ?? []).map(v => v.variantImage),
  ].filter((src): src is string => !!src && src !== data.bigImage);
  return splitSpecifications({ Images: urls }).specImages;
}
