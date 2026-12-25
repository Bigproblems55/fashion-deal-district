import { createHash } from 'node:crypto';

type Item = { id: string; category: string };

// Paginate across two independently mixed groups without dropping results at
// the boundary when the available group ends halfway through a page.
export function availableFirstPage<T extends Item & { stock: number }>(items: T[], size: number, page: number, seed: string) {
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(size) || size < 1) return [];
  const available = items.filter(item => item.stock > 0);
  const start = (page - 1) * size;
  const result = mixedPage(available, size, page, seed);
  if (result.length === size) return result;
  const soldOut = items.filter(item => item.stock <= 0);
  const offset = Math.max(0, start - available.length);
  const soldOutPage = Math.floor(offset / size) + 1;
  const remainder = mixedPage(soldOut, size, soldOutPage, seed).slice(offset % size);
  if (result.length + remainder.length < size && offset % size !== 0) {
    remainder.push(...mixedPage(soldOut, size, soldOutPage + 1, seed));
  }
  return result.concat(remainder.slice(0, size - result.length));
}

function groups<T extends Item>(items: T[]) {
  const buckets = new Map<string, T[]>();
  for (const item of items) {
    const key = item.category.trim().toLowerCase();
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key)!.push(item);
  }
  return [...buckets.values()];
}

// Keep the order within each category, taking one from each before repeating.
export function alternateCategories<T extends Item>(items: T[]) {
  const buckets = groups(items);
  const result: T[] = [];
  for (let round = 0; result.length < items.length; round++) {
    for (const bucket of buckets) {
      if (round < bucket.length) result.push(bucket[round]);
    }
  }
  return result;
}

export function mixedPage<T extends Item>(items: T[], size: number, page: number, seed: string) {
  if (!items.length || !Number.isInteger(page) || page < 1 || !Number.isInteger(size) || size < 1) return [];
  const pages = Math.ceil(items.length / size);
  if (page > pages) return [];
  const shuffle = (list: T[]) => list
    .map(item => ({ item, key: createHash('sha256').update(seed).update(item.id).digest().readUInt32BE() }))
    .sort((a, b) => a.key - b.key || a.item.id.localeCompare(b.item.id))
    .map(({ item }) => item);

  // Deal each category across pages. This keeps even the last pages varied,
  // without showing an item twice or exhausting the small categories early.
  const selected: T[] = [];
  let slot = 0;
  for (const bucket of groups(shuffle(items))) {
    for (const item of bucket) {
      const row = Math.floor(slot / pages);
      const column = slot % pages;
      // The last page may be short. Skip its missing slots.
      const lastSize = items.length - (pages - 1) * size;
      if (row >= lastSize && column === pages - 1) slot++;
      if (slot % pages === page - 1) selected.push(item);
      slot++;
    }
  }
  return alternateCategories(shuffle(selected));
}
