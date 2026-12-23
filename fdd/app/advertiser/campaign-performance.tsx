import { prisma } from '@/db/prisma';
import type { AnalyticsPeriod } from '@/lib/analytics';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

type Campaign = { id: string; tier: string; placement: string };

export default async function CampaignPerformance({
  campaigns,
  period,
  now,
}: {
  campaigns: Campaign[];
  period: AnalyticsPeriod;
  now: Date;
}) {
  if (!campaigns.length) return null;
  const days = { day: 1, week: 7, month: 30 }[period];
  // Only IDs from the signed-in advertiser's campaigns enter this query.
  const totals = await prisma.analyticsEvent.groupBy({
    by: ['target', 'type'],
    where: {
      target: { in: campaigns.map((c) => c.id) },
      type: { in: ['ad_impression', 'ad_click'] },
      createdAt: { gte: new Date(now.getTime() - days * 86400000), lte: now },
    },
    _count: { _all: true },
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle>Your banner performance</CardTitle>
        <p className="text-sm text-muted-foreground">
          Last {days === 1 ? '24 hours' : days + ' days'}. An impression counts
          once per page visit when at least half the banner is visible. Visitors
          who turn off analytics are excluded.
        </p>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Banner placement</TableHead>
              <TableHead className="text-right">Impressions</TableHead>
              <TableHead className="text-right">Clicks</TableHead>
              <TableHead className="text-right">Click-through rate</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {campaigns.map((campaign) => {
              const count = (type: string) =>
                totals.find(
                  (row) => row.target === campaign.id && row.type === type,
                )?._count._all ?? 0;
              const impressions = count('ad_impression');
              const clicks = count('ad_click');
              return (
                <TableRow key={campaign.id}>
                  <TableCell className="capitalize">
                    {campaign.tier} · {campaign.placement.replaceAll('-', ' ')}
                  </TableCell>
                  <TableCell className="text-right">
                    {impressions.toLocaleString()}
                  </TableCell>
                  <TableCell className="text-right">
                    {clicks.toLocaleString()}
                  </TableCell>
                  <TableCell className="text-right">
                    {impressions
                      ? ((clicks * 100) / impressions).toFixed(2) + '%'
                      : '—'}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
