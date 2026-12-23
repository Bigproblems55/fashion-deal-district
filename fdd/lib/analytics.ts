import { searchTerm } from './search-analytics';
import { prisma } from '@/db/prisma';
import { BITCOIN_TESTNET_METHOD } from './bitcoin-testnet-method';

export type AnalyticsPeriod = 'day' | 'week' | 'month';

export async function getCustomerAnalyticsCutoff() {
  const reset = await prisma.analyticsSectionClear.findUnique({ where: { section: 'customerAnalytics' } });
  return reset?.clearedAt;
}

export async function getPageVisitsByUser(period: AnalyticsPeriod, resetAt?: Date) {
  const days = period === 'day' ? 1 : period === 'week' ? 7 : 30;
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const cleared = await prisma.analyticsSectionClear.findUnique({ where: { section: 'pagesByUser' } });
  const cutoff = cleared && (!resetAt || cleared.clearedAt > resetAt) ? cleared.clearedAt : resetAt;
  const visits = await prisma.analyticsEvent.groupBy({
    by: ['userId', 'path'],
    where: {
      type: 'page_view',
      userId: { not: null },
      user: { role: { not: 'admin' } },
      createdAt: { gte: since, gt: cutoff },
    },
    _count: { _all: true },
  });
  const userIds = [...new Set(visits.flatMap(({ userId }) => userId ? [userId] : []))];
  if (!userIds.length) return [];

  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, username: true, name: true, email: true },
  });
  const usersById = new Map(users.map((user) => [user.id, user]));
  const pages = new Map<string, { id: string; user: string; path: string; count: number }>();
  for (const visit of visits) {
    const user = visit.userId && usersById.get(visit.userId);
    if (!user) continue;
    const path = visit.path.split('?')[0];
    const id = `${user.id}:${path}`;
    const existing = pages.get(id);
    if (existing) existing.count += visit._count._all;
    else pages.set(id, { id, user: user.username || user.email || user.name, path, count: visit._count._all });
  }
  return [...pages.values()].sort((a, b) =>
    b.count - a.count || a.user.localeCompare(b.user) || a.path.localeCompare(b.path),
  );
}

export async function getAnalyticsDashboard(period: AnalyticsPeriod, resetAt?: Date, audience: 'admin' | 'advertiser' = 'admin') {
  const now = new Date();
  const days = period === 'day' ? 1 : period === 'week' ? 7 : 30;
  const since = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  const createdAt = { gte: since, gt: resetAt };
  const [events, orders, products, clearRows, reviewUsers, reviewProducts] = await Promise.all([
    prisma.analyticsEvent.findMany({
      where: {
        createdAt,
        type: { not: 'ad_impression' },
        OR: [{ userId: null }, { user: { role: { not: 'admin' } } }],
      },
      orderBy: { createdAt: 'desc' },
      take: 10000,
      include: { user: { select: { name: true, username: true, email: true } } },
    }),
    prisma.order.findMany({
      where: { createdAt, paymentMethod: { not: BITCOIN_TESTNET_METHOD }, user: { role: { not: 'admin' } } },
      orderBy: { createdAt: 'desc' },
      take: 500,
      select: { id: true, createdAt: true, totalPrice: true, couponCode: true, couponDiscount: true, pointsRedeemed: true, pointsDiscount: true, guestEmail: true, user: { select: { email: true } } },
    }),
    prisma.product.count(),
    prisma.analyticsSectionClear.findMany(),
    prisma.user.findMany({
      where: { role: { not: 'admin' }, Review: { some: {} } },
      select: { id: true, name: true, username: true, _count: { select: { Review: true } } },
      orderBy: { Review: { _count: 'desc' } },
      take: 10000,
    }),
    prisma.product.findMany({
      where: { Review: { some: {} } },
      select: { id: true, name: true, slug: true, _count: { select: { Review: true } } },
      orderBy: [{ Review: { _count: 'desc' } }, { name: 'asc' }],
      take: 10000,
    }),
  ]);

  const clearedAt = new Map(clearRows.map((row) => [row.section, row.clearedAt]));
  const visibleAfterClear = <T extends { createdAt: Date }>(section: string, rows: T[]) => {
    const cutoff = clearedAt.get(section);
    return cutoff ? rows.filter((row) => row.createdAt > cutoff) : rows;
  };

  function pageLabel(value: string | null) {
    if (!value || audience === 'admin') return value;
    try {
      const parsed = new URL(value, 'https://store.invalid');
      if (parsed.origin !== 'https://store.invalid') return parsed.hostname;
      return parsed.pathname.startsWith('/order/') ? '/order' : parsed.pathname;
    } catch { return null; }
  }
  const pageViews = events.filter((event) => event.type === 'page_view');
  const clicks = events.filter((event) => event.type === 'click' || event.type === 'ad_click');
  // Each search already has a page view. Count it once, even if the
  // separate search event is missing or outside the event limit.
  const searches = pageViews.flatMap(event => {
    const searchQuery = searchTerm(event.path, event.searchQuery);
    return searchQuery ? [{ createdAt: event.createdAt, searchQuery }] : [];
  });
  const wishlist = events.filter((event) => event.type === 'wishlist_add' || event.type === 'wishlist_remove');
  const uniqueSessions = new Set(pageViews.map((event) => event.sessionId)).size;
  const uniqueIps = new Set(pageViews.map((event) => event.ipAddress).filter(Boolean)).size;

  const countBy = (values: (string | null)[]) => Array.from(values.reduce((map, value) => {
    if (value) map.set(value, (map.get(value) || 0) + 1);
    return map;
  }, new Map<string, number>())).map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);

  const userName = (event: (typeof events)[number]) => event.user?.username || event.user?.name || event.user?.email || 'Guest';
  const referrerRows = visibleAfterClear('referrers', pageViews);
  const referrerUsers = new Map<string, Set<string>>();
  for (const event of referrerRows) {
    if (!event.referrer) continue;
    const users = referrerUsers.get(event.referrer) || new Set<string>();
    users.add(userName(event));
    referrerUsers.set(event.referrer, users);
  }

  const bucketCount = period === 'day' ? 24 : days;
  const bucketMs = period === 'day' ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  const traffic = Array.from({ length: bucketCount }, (_, index) => {
    const start = new Date(now.getTime() - (bucketCount - index) * bucketMs);
    const end = new Date(start.getTime() + bucketMs);
    const values = pageViews.filter((event) => event.createdAt >= start && event.createdAt < end);
    return {
      label: period === 'day' ? start.toLocaleTimeString('en-US', { hour: 'numeric' }) : start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      views: values.length,
      visitors: new Set(values.map((event) => event.sessionId)).size,
    };
  });
  const sessionPageMap = new Map<string, { id: string; ip: string; sessionId: string; path: string; referrer: string | null; occurredAt: Date; viewCount: number }>();
  const sessionLabels = new Map<string, string>();
  for (const event of visibleAfterClear('sessions', pageViews)) {
    const path = pageLabel(event.path) || '/';
    const key = `${event.sessionId}:${path}`;
    const current = sessionPageMap.get(key);
    if (current) current.viewCount += 1;
    else {
      const admin = audience === 'admin';
      if (!sessionLabels.has(event.sessionId)) {
        sessionLabels.set(event.sessionId, `#${sessionLabels.size + 1}`);
      }
      sessionPageMap.set(key, {
        id: event.id,
        ip: admin ? event.ipAddress || 'Unknown' : '',
        sessionId: admin ? event.sessionId : sessionLabels.get(event.sessionId)!,
        path, referrer: pageLabel(event.referrer), occurredAt: event.createdAt, viewCount: 1,
      });
    }
  }

  return {
    generatedAt: now,
    period,
    totals: { views: pageViews.length, visitors: uniqueSessions, uniqueIps, clicks: clicks.length, adClicks: events.filter((event) => event.type === 'ad_click').length, searches: searches.length, orders: orders.length, products },
    traffic,
    pages: countBy(visibleAfterClear('pages', pageViews).map((event) => pageLabel(event.path))),
    referrers: countBy(referrerRows.map((event) => pageLabel(event.referrer))).map((row) => ({ ...row, users: Array.from(referrerUsers.get(row.label) || []) })),
    searches: countBy(visibleAfterClear('searches', searches).map((event) => event.searchQuery)),
    sessions: Array.from(sessionPageMap.values()),
    clicks: visibleAfterClear('clicks', clicks).map((event) => ({ id: event.id, type: event.type, ip: event.ipAddress || 'Unknown', path: event.path, target: event.target || 'Unknown', occurredAt: event.createdAt })),
    wishlist: visibleAfterClear('wishlist', wishlist).map((event) => ({ id: event.id, type: event.type, target: event.target || 'Unknown', occurredAt: event.createdAt, user: userName(event) })),
    orders: visibleAfterClear('orders', orders).map((order) => ({ ...order, totalPrice: Number(order.totalPrice), couponDiscount: Number(order.couponDiscount), pointsDiscount: Number(order.pointsDiscount) })),
    reviewUsers: reviewUsers.map((user) => ({ id: user.id, name: user.username || user.name, count: user._count.Review })),
    reviewProducts: reviewProducts.map((product) => ({ id: product.id, name: product.name, slug: product.slug, count: product._count.Review })),
  };
}
