import type { Metadata } from 'next';
import AnalyticsDashboard from '@/components/analytics-dashboard';
import { getAnalyticsDashboard, getCustomerAnalyticsCutoff, getPageVisitsByUser, type AnalyticsPeriod } from '@/lib/analytics';
import { requireAdmin } from '@/lib/auth-guard';

export const metadata: Metadata = { title: 'Customer Analytics' };

export default async function AdminAnalyticsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const params = await searchParams;
  const requested = params.period;
  const period: AnalyticsPeriod = requested === 'day' || requested === 'week' ? requested : 'month';
  const resetAt = await getCustomerAnalyticsCutoff();
  const [data, pageVisitsByUser] = await Promise.all([
    getAnalyticsDashboard(period, resetAt),
    getPageVisitsByUser(period, resetAt),
  ]);
  return <AnalyticsDashboard data={data} pageVisitsByUser={pageVisitsByUser} basePath="/admin/analytics" params={params} isAdmin />;
}
