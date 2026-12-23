import { alternateCategories, mixedPage } from '../lib/product-mix';

const products = (category: string, count: number) =>
  Array.from({ length: count }, (_, i) => ({ id: category + i, category }));

test('alternates categories without reversing the ranking within each one', () => {
  const items = [...products('A', 3), ...products('B', 2), ...products('C', 1)];
  expect(alternateCategories(items).map(item => item.id))
    .toEqual(['A0', 'B0', 'C0', 'A1', 'B1', 'A2']);
});

test('each full page gets an even share of each category', () => {
  const items = [...products('A', 12), ...products('B', 8), ...products('C', 4)];
  for (let page = 1; page <= 4; page++) {
    const result = mixedPage(items, 6, page, 'mix');
    expect(result.map(p => p.category).sort()).toEqual(['A', 'A', 'A', 'B', 'B', 'C']);
  }
});

test('the same seed restores pages and a new seed reshuffles them', () => {
  const items = products('A', 50);
  const first = mixedPage(items, 18, 1, 'first');
  expect(mixedPage([...items].reverse(), 18, 1, 'first')).toEqual(first);
  expect(mixedPage(items, 18, 1, 'second')).not.toEqual(first);
});

test.each([0, 1, 17, 18, 19, 35, 36, 37, 1340])('covers %i results exactly once', count => {
  const items = products('A', count).map((item, i) => ({ ...item, category: String(i % 13) }));
  const pages = Array.from({ length: Math.ceil(count / 18) }, (_, i) => mixedPage(items, 18, i + 1, 'seed'));
  expect(pages.map(p => p.length)).toEqual(pages.map((_, i) => Math.min(18, count - i * 18)));
  expect(new Set(pages.flat().map(p => p.id)).size).toBe(count);
  expect(mixedPage(items, 18, pages.length + 1, 'seed')).toEqual([]);
});
