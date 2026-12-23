import slugify from 'slugify';

export function copyRows(sql, tableName) {
  const marker = `COPY public.${tableName} `;
  const start = sql.indexOf(marker);
  if (start === -1) throw new Error(`COPY data for ${tableName} was not found`);
  const dataStart = sql.indexOf('\n', start) + 1;
  const dataEnd = sql.indexOf('\n\\.\n', dataStart);
  if (dataEnd === -1) throw new Error(`COPY data for ${tableName} is incomplete`);
  return sql.slice(dataStart, dataEnd).split('\n').filter(Boolean).map((line) => line.split('\t').map(decodeCopyValue));
}

function decodeCopyValue(value) {
  if (value === '\\N') return null;
  return value.replace(/\\([0-7]{1,3}|x[0-9a-fA-F]{2}|.)/g, (_, escape) => {
    if (/^[0-7]/.test(escape)) return String.fromCharCode(Number.parseInt(escape, 8));
    if (escape.startsWith('x')) return String.fromCharCode(Number.parseInt(escape.slice(1), 16));
    return { b: '\b', f: '\f', n: '\n', r: '\r', t: '\t', v: '\v' }[escape] ?? escape;
  });
}

export function productSlug(name, sourceId) {
  const base = slugify(name, { lower: true, strict: true, trim: true }).slice(0, 110) || 'product';
  return `${base}-${sourceId.toLowerCase().replace(/[^a-z0-9]/g, '').slice(-24)}`;
}

export function legacyProductSlug(name, sourceId) {
  const base = slugify(name, { lower: true, strict: true, trim: true }).slice(0, 110) || 'product';
  return `${base}-cj-${sourceId.toLowerCase().replace(/[^a-z0-9]/g, '').slice(-24)}`;
}

