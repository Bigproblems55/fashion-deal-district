/** @jest-environment node */
import { NextRequest } from 'next/server';
import { POST } from '../app/api/analytics/route';
import { getAnalyticsDashboard } from '../lib/analytics';
import { searchTerm } from '../lib/search-analytics';
import { auth } from '@/auth';

const mockRows: Record<string, unknown>[] = [];
jest.mock('@/auth', () => ({ auth: jest.fn() }));
jest.mock('@/db/prisma', () => ({
  prisma: {
    analyticsEvent: {
      create: ({ data }: { data: Record<string, unknown> }) => ({
        ...data,
        id: String(mockRows.length),
        createdAt: new Date(Date.now() - 1000),
      }),
      findMany: async () => mockRows,
    },
    $transaction: async (rows: Record<string, unknown>[]) =>
      mockRows.push(...rows),
    analyticsSectionClear: { findMany: async () => [] },
    order: { findMany: async () => [] },
    product: { findMany: async () => [], count: async () => 0 },
    user: { findMany: async () => [] },
  },
}));

beforeEach(() => {
  mockRows.length = 0;
  (auth as jest.Mock).mockResolvedValue({
    user: { id: 'customer', role: 'user' },
  });
});

function visit(path: string, cookie = 'allow', searchQuery?: string) {
  return POST(
    new NextRequest('https://store.example/api/analytics', {
      method: 'POST',
      headers: {
        cookie: 'analyticsConsent=' + cookie + '; analyticsSessionId=secret',
        'x-real-ip': '192.0.2.1',
      },
      body: JSON.stringify({ type: 'page_view', path, searchQuery }),
    }),
  );
}

test('consented searches and visits reach both dashboards without double counting', async () => {
  await visit('/search?category=all&q=rose+gold', 'allow', 'rose gold');
  await visit('/search?q=rose+gold');
  await visit('/product/watch');
  const admin = await getAnalyticsDashboard('month');
  expect(admin.totals).toMatchObject({ views: 3, searches: 2 });
  expect(admin.searches).toEqual([{ label: 'rose gold', count: 2 }]);
  expect(admin.sessions).toHaveLength(3);
  const advertiser = await getAnalyticsDashboard(
    'month',
    undefined,
    'advertiser',
  );
  expect(advertiser.searches).toEqual(admin.searches);
  expect(advertiser.sessions).toHaveLength(2);
  expect(advertiser.sessions[0]).toMatchObject({
    path: '/search',
    viewCount: 2,
    sessionId: '#1',
    ip: '',
  });
});

test('default filters are views only, and opted-out or admin visits are excluded', async () => {
  await visit('/search?q=all');
  await visit('/search?q=private', 'deny');
  (auth as jest.Mock).mockResolvedValue({ user: { role: 'admin' } });
  expect((await visit('/search?q=admin')).headers.get('x-page-view')).toBe(
    'admin',
  );
  const data = await getAnalyticsDashboard('day');
  expect(data.totals).toMatchObject({ views: 1, searches: 0 });
  expect(data.searches).toEqual([]);
});

test('search parameters on other pages do not count as searches', () => {
  expect(searchTerm('/product/watch?q=all', 'watch')).toBeNull();
});

test('a signed-in advertiser updates views and visitor totals after a successful write', async () => {
  (auth as jest.Mock).mockResolvedValue({
    user: { id: 'advertiser', role: 'useradvertiser' },
  });
  const result = await visit('/search?q=silver+watch');
  expect(result.headers.get('x-page-view')).toBe('recorded');
  const report = await getAnalyticsDashboard('day', undefined, 'advertiser');
  expect(report.totals).toMatchObject({ views: 1, visitors: 1, searches: 1 });
  expect(report.traffic.reduce((total, row) => total + row.views, 0)).toBe(1);
  expect(
    (await visit('/product/watch', 'deny')).headers.get('x-page-view'),
  ).toBe('privacy');
});

test('a product click increases the click total and appears in recent clicks once', async () => {
  const click = () =>
    POST(
      new NextRequest('https://store.example/api/analytics', {
        method: 'POST',
        headers: {
          cookie: 'analyticsConsent=allow; analyticsSessionId=secret',
        },
        body: JSON.stringify({
          type: 'click',
          path: '/search',
          target: 'Silver watch',
        }),
      }),
    );
  const response = await click();
  expect(response.headers.get('x-click')).toBe('recorded');
  expect(response.headers.has('x-page-view')).toBe(false);
  (auth as jest.Mock).mockResolvedValue({ user: { role: 'admin' } });
  expect((await click()).headers.has('x-click')).toBe(false);
  const data = await getAnalyticsDashboard('day');
  expect(data.totals).toMatchObject({ clicks: 1, views: 0 });
  expect(data.clicks).toHaveLength(1);
  expect(data.clicks[0]).toMatchObject({
    type: 'click',
    target: 'Silver watch',
    path: '/search',
  });
});
