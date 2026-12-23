function parseList(value) {
  if (Array.isArray(value)) return value.map(String).map((item) => item.trim()).filter(Boolean);
  if (typeof value !== 'string' || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.map(String).map((item) => item.trim()).filter(Boolean);
  } catch {}
  return value.split(/[,;-]/).map((item) => item.trim()).filter(Boolean);
}

function unique(values) {
  return [...new Set(values.filter((value) => typeof value === 'string' && value.trim()).map((value) => value.trim()))];
}

function numericRange(values) {
  const numbers = values.map(Number).filter(Number.isFinite);
  if (numbers.length === 0) return null;
  const minimum = Math.min(...numbers);
  const maximum = Math.max(...numbers);
  return minimum === maximum ? `${minimum}` : `${minimum}–${maximum}`;
}

function publicVariant(variant) {
  return {
    name: variant.variantNameEn || variant.variantName || null,
    options: variant.variantKey || null,
    image: variant.variantImage || variant.variantImg || variant.image || null,
    weightGrams: Number(variant.variantWeight) || null,
    lengthMm: Number(variant.variantLength) || null,
    widthMm: Number(variant.variantWidth) || null,
    heightMm: Number(variant.variantHeight) || null,
  };
}

function productDetails(data) {
  const variants = Array.isArray(data.variants) ? data.variants.map(publicVariant) : [];
  const optionNames = parseList(data.productKeyEn || data.productKeyEnSet || data.productKeySet);
  const optionValues = variants.map((variant) => variant.options).filter(Boolean);
  const colorOptionIndex = optionNames.findIndex((option) => /colou?r/i.test(option));
  const colors = colorOptionIndex >= 0
    ? unique(optionValues.map((value) => value.split('-')[colorOptionIndex]).filter(Boolean))
    : [];
  const materials = parseList(data.materialNameEnSet || data.materialNameEn);
  const productImages = Array.isArray(data.productImageSet) ? data.productImageSet : [];
  const variantImages = variants.map((variant) => variant.image).filter(Boolean);
  const specifications = {
    ...(materials.length ? { Material: unique(materials).join(', ') } : {}),
    ...(data.productWeight ? { 'Product weight': `${data.productWeight} g` } : {}),
    ...(data.packingWeight ? { 'Package weight': `${data.packingWeight} g` } : {}),
    ...(data.productUnit ? { 'Sold as': data.productUnit } : {}),
    ...(optionNames.length ? { Options: unique(optionNames).join(', ') } : {}),
    ...(colors.length ? { Colors: colors.join(', ') } : {}),
    ...(optionValues.length ? { 'Available variants': unique(optionValues).join(', ') } : {}),
    ...(numericRange(variants.map((variant) => variant.lengthMm)) ? { 'Length range': `${numericRange(variants.map((variant) => variant.lengthMm))} mm` } : {}),
    ...(numericRange(variants.map((variant) => variant.widthMm)) ? { 'Width range': `${numericRange(variants.map((variant) => variant.widthMm))} mm` } : {}),
    ...(numericRange(variants.map((variant) => variant.heightMm)) ? { 'Height range': `${numericRange(variants.map((variant) => variant.heightMm))} mm` } : {}),
  };
  return { specifications, variants, images: unique([data.bigImage, ...productImages, ...variantImages]), colors };
}

async function jsonRequest(url, options = {}) {
  const response = await fetch(url, options);
  const body = await response.json();
  if (!response.ok || (body.code !== 200 && body.code !== 0)) {
    throw new Error(`${body.code || response.status}: ${body.message || 'CJ API request failed'}`);
  }
  return body.data;
}

export { productDetails, jsonRequest, unique };
