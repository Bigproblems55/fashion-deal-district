import ReportRefresh from '@/components/report-refresh';
import type { AnalyticsAccessLevel } from '@/lib/advertising-reports';
import Link from 'next/link';
import { BarChart3, Eye, MousePointerClick, Package, Search, ShoppingCart, Users } from 'lucide-react';
import type { getAnalyticsDashboard, getPageVisitsByUser } from '@/lib/analytics';
import { clearAnalyticsSection, type AnalyticsSection } from '@/lib/actions/analytics.actions';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type Data = Awaited<ReturnType<typeof getAnalyticsDashboard>>;
type PageVisitsByUser = Awaited<ReturnType<typeof getPageVisitsByUser>>;
type PageParams = Record<string, string | undefined>;
const PAGE_SIZE = 13;
const icons = [Eye, Users, MousePointerClick, Search, ShoppingCart, Package, BarChart3];

function sectionPage<T>(rows: T[], key: string, params: PageParams, pageSize = PAGE_SIZE) {
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const requested = Number.parseInt(params[key] || '1', 10);
  const page = Math.min(totalPages, Math.max(1, Number.isFinite(requested) ? requested : 1));
  return { rows: rows.slice((page - 1) * pageSize, page * pageSize), page, totalPages };
}

function pageHref(basePath: string, params: PageParams, key: string, page: number) {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) if (value) query.set(name, value);
  query.set(key, String(page));
  return `${basePath}?${query.toString()}`;
}

function Pagination({ basePath, params, pageKey, page, totalPages }: { basePath: string; params: PageParams; pageKey: string; page: number; totalPages: number }) {
  return <div className="mt-4 flex items-center justify-center gap-2 text-sm">
    {page > 1 ? <Button nativeButton={false} variant="outline" size="sm" render={<Link href={pageHref(basePath, params, pageKey, page - 1)} />}>Prev</Button> : <Button variant="outline" size="sm" disabled>Prev</Button>}
    <form action={basePath} method="get" className="flex items-center gap-2">
      {Object.entries(params).filter(([key, value]) => key !== pageKey && value).map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />)}
      <Input key={page} className="h-9 w-16 border px-2 text-center" type="number" name={pageKey} min={1} max={totalPages} defaultValue={page} aria-label={`Page number, ${totalPages} pages total`} />
    </form>
    {page < totalPages ? <Button nativeButton={false} variant="outline" size="sm" render={<Link href={pageHref(basePath, params, pageKey, page + 1)} />}>Next</Button> : <Button variant="outline" size="sm" disabled>Next</Button>}
  </div>;
}

function ClearButton({ section, isAdmin, label = 'Clear' }: { section: AnalyticsSection; isAdmin: boolean; label?: string }) {
  return isAdmin ? <form action={clearAnalyticsSection.bind(null, section)}><Button type="submit" variant="destructive" size="xs">{label}</Button></form> : null;
}

function SectionHeader({ title, section, isAdmin }: { title: string; section: AnalyticsSection; isAdmin: boolean }) {
  return <CardHeader className="flex-row items-center justify-between gap-4"><CardTitle>{title}</CardTitle><ClearButton section={section} isAdmin={isAdmin} /></CardHeader>;
}

function userPageKey(label: string) {
  let hash = 0;
  for (let index = 0; index < label.length; index += 1) hash = ((hash << 5) - hash + label.charCodeAt(index)) | 0;
  return `referrerUsers${Math.abs(hash)}Page`;
}

function RankedList({ title, rows, section, pageKey, basePath, params, isAdmin, showUsers = false, paginateUsers = false }: { title: string; rows: { label: string; count: number; users?: string[] }[]; section: AnalyticsSection; pageKey: string; basePath: string; params: PageParams; isAdmin: boolean; showUsers?: boolean; paginateUsers?: boolean }) {
  const paged = sectionPage(rows, pageKey, params);
  return <Card><SectionHeader title={title} section={section} isAdmin={isAdmin} /><CardContent className="space-y-3">
    {paged.rows.length ? paged.rows.map((row) => {
      const usersKey = userPageKey(row.label);
      const users = paginateUsers
        ? sectionPage(row.users || [], usersKey, params, 10)
        : { rows: row.users || [], page: 1, totalPages: 1 };
      return <div key={row.label} className="flex justify-between gap-4 border-b pb-3 text-sm last:border-b-0">
        <div className="min-w-0 flex-1"><span className="block truncate" title={row.label}>{row.label}</span>{showUsers && <>{users.rows.length ? <ol className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">{users.rows.map((user, index) => <li key={`${user}-${index}`}><span className="mr-1">{(users.page - 1) * 10 + index + 1}.</span>{user}</li>)}</ol> : <span className="mt-1 block text-xs text-muted-foreground">Guest</span>}{paginateUsers && <Pagination basePath={basePath} params={params} pageKey={usersKey} page={users.page} totalPages={users.totalPages} />}</>}</div>
        <strong>{row.count}</strong>
      </div>;
    }) : <p className="text-sm text-muted-foreground">No activity in this period.</p>}
    <Pagination basePath={basePath} params={params} pageKey={pageKey} page={paged.page} totalPages={paged.totalPages} />
  </CardContent></Card>;
}

function ReviewRanking({ title, rows, pageKey, basePath, params, href }: { title: string; rows: { id: string; name: string; count: number }[]; pageKey: string; basePath: string; params: PageParams; href: (row: { id: string; name: string; count: number }) => string }) {
  const paged = sectionPage(rows, pageKey, params, 10);
  return <Card><CardHeader><CardTitle>{title}</CardTitle></CardHeader><CardContent>
    {paged.rows.length ? <div className="space-y-3">{paged.rows.map((row, index) => <div key={row.id} className="flex items-center justify-between gap-4 border-b pb-3 text-sm last:border-b-0"><div className="min-w-0"><span className="mr-2 text-muted-foreground">{(paged.page - 1) * 10 + index + 1}.</span><Link className="font-medium underline-offset-4 hover:underline" href={href(row)}>{row.name}</Link></div><strong>{row.count} {row.count === 1 ? 'review' : 'reviews'}</strong></div>)}</div> : <p className="text-sm text-muted-foreground">No reviews yet.</p>}
    <Pagination basePath={basePath} params={params} pageKey={pageKey} page={paged.page} totalPages={paged.totalPages} />
  </CardContent></Card>;
}

export default function AnalyticsDashboard({ data, pageVisitsByUser, basePath, params, isAdmin = false, accessLevel = 'full', currentPackage, packageEndsAt }: { data: Data; pageVisitsByUser?: PageVisitsByUser; basePath: string; params: PageParams; isAdmin?: boolean; accessLevel?: AnalyticsAccessLevel; currentPackage?: string; packageEndsAt?: Date | null }) {
  const stats = [['Page views', data.totals.views], ['Visitors', data.totals.visitors], ['Clicks', data.totals.clicks], ['Searches', data.totals.searches], ['Orders', data.totals.orders], ['Products', data.totals.products], ['Ad clicks', data.totals.adClicks]] as const;
  const maxViews = Math.max(1, ...data.traffic.map((point) => point.views));
  const sessions = sectionPage(data.sessions, 'sessionsPage', params);
  const clicks = sectionPage(data.clicks, 'clicksPage', params);
  const wishlist = sectionPage(data.wishlist, 'wishlistPage', params);
  const orders = sectionPage(data.orders, 'ordersPage', params);
  const userPages = sectionPage(pageVisitsByUser ?? [], 'pagesByUserPage', params);
  const packageDaysRemaining = packageEndsAt ? Math.max(0, Math.ceil((packageEndsAt.getTime() - data.generatedAt.getTime()) / (24 * 60 * 60 * 1000))) : 0;

  return <div className="space-y-8">
    <ReportRefresh />
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-xl">
        <h1 className="text-3xl font-bold">Customer Analytics</h1>
        <p className="mt-2 text-muted-foreground">Storefront activity excludes admin accounts and visitors who opt out.</p>
        {!isAdmin && accessLevel !== 'full' && (
          <p className="mt-2 text-sm">
            {accessLevel === 'bronze' && 'Search terms are available with Silver and above. '}
            Recent page visits by session are available with Gold and above.
          </p>
        )}
      </div>
      <div className="flex flex-col items-end gap-3">
        {currentPackage && <div className="text-right"><p className="text-sm text-muted-foreground">Current advertising package</p><p className="text-xl font-bold capitalize">{currentPackage} package</p><Button className="mt-2 rounded-full" size="sm" nativeButton={false} render={<Link href="/advertise" />}>Upgrade Now</Button><p className="mt-2 text-sm text-muted-foreground">{packageDaysRemaining} {packageDaysRemaining === 1 ? 'day' : 'days'} until a new subscription is needed</p></div>}
        <div className="flex flex-wrap items-center gap-3">
          <a className="text-sm underline underline-offset-4" href={basePath + '?period=' + data.period}>Refresh analytics</a>
          <ClearButton section="customerAnalytics" isAdmin={isAdmin} label="Reset customer analytics" />
          <div className="flex border">{(['day', 'week', 'month'] as const).map((period) => <Link key={period} href={`${basePath}?period=${period}`} className={`px-4 py-2 text-sm capitalize ${data.period === period ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}>{period}</Link>)}</div>
        </div>
      </div>
    </div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-7">{stats.map(([label, value], index) => { const Icon = icons[index]; return <Card key={label}><CardHeader className="flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm">{label}</CardTitle><Icon className="size-4 text-muted-foreground" /></CardHeader><CardContent><p className="text-2xl font-bold">{value}</p></CardContent></Card>; })}</div>
    <Card><CardHeader><CardTitle>Views and visitors</CardTitle></CardHeader><CardContent><div className="flex h-64 items-end gap-1 border-b border-l px-2 pt-4">{data.traffic.map((point) => <div key={point.label} className="group relative flex h-full min-w-0 flex-1 items-end" title={`${point.label}: ${point.views} views, ${point.visitors} visitors`}><div className="w-full bg-primary/80 transition-opacity hover:opacity-70" style={{ height: `${Math.max(point.views ? 4 : 0, point.views / maxViews * 100)}%` }} /><span className="absolute -bottom-6 left-1/2 hidden -translate-x-1/2 whitespace-nowrap text-[10px] text-muted-foreground first:block last:block sm:group-hover:block">{point.label}</span></div>)}</div><div className="mt-8 flex gap-5 text-xs text-muted-foreground"><span>Bars: page views</span><span>{data.totals.uniqueIps} unique IP addresses</span></div></CardContent></Card>
    {(accessLevel === 'silver' || accessLevel === 'full') && <div className="grid gap-4 lg:grid-cols-3"><RankedList title="Top pages" rows={data.pages} section="pages" pageKey="pagesPage" basePath={basePath} params={params} isAdmin={isAdmin} /><RankedList title="Referring pages" rows={data.referrers} section="referrers" pageKey="referrersPage" basePath={basePath} params={params} isAdmin={isAdmin} showUsers={isAdmin} paginateUsers={basePath === '/advertiser'} /><RankedList title="Search terms" rows={data.searches} section="searches" pageKey="searchesPage" basePath={basePath} params={params} isAdmin={isAdmin} /></div>}
    {isAdmin && pageVisitsByUser && (
      <Card>
        <SectionHeader title="Most frequently visited pages by user" section="pagesByUser" isAdmin />
        <CardContent>
          {userPages.rows.length ? (
            <Table>
              <TableHeader><TableRow><TableHead>User</TableHead><TableHead>Page</TableHead><TableHead>Visits</TableHead></TableRow></TableHeader>
              <TableBody>
                {userPages.rows.map(({ id, user, path, count }) => (
                  <TableRow key={id}><TableCell>{user}</TableCell><TableCell>{path}</TableCell><TableCell>{count}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
          ) : <p className="text-sm text-muted-foreground">No signed-in customer visits in this period.</p>}
          {userPages.totalPages > 1 && <Pagination basePath={basePath} params={params} pageKey="pagesByUserPage" page={userPages.page} totalPages={userPages.totalPages} />}
        </CardContent>
      </Card>
    )}
    {accessLevel === 'full' && (
      <Card>
        <SectionHeader title="Recent page visits by session" section="sessions" isAdmin={isAdmin} />
        <CardContent>
          {sessions.rows.length ? (
            <Table>
              <TableHeader><TableRow>
                <TableHead>Last visit</TableHead>
                {isAdmin && <TableHead>IP address</TableHead>}
                <TableHead>Session</TableHead><TableHead>Page</TableHead>
                <TableHead>Visits</TableHead><TableHead>Referrer</TableHead>
              </TableRow></TableHeader>
              <TableBody>{sessions.rows.map(row => (
                <TableRow key={row.id}>
                  <TableCell>{formatDateTime(row.occurredAt).dateTime}</TableCell>
                  {isAdmin && <TableCell>{row.ip}</TableCell>}
                  <TableCell className="font-mono text-xs">{row.sessionId.slice(0, 8)}</TableCell>
                  <TableCell>{row.path}</TableCell>
                  <TableCell>{row.viewCount}</TableCell>
                  <TableCell className="max-w-64 truncate">{row.referrer || 'Direct'}</TableCell>
                </TableRow>
              ))}</TableBody>
            </Table>
          ) : <p className="text-sm text-muted-foreground">No page visits in this period.</p>}
          <Pagination basePath={basePath} params={params} pageKey="sessionsPage" page={sessions.page} totalPages={sessions.totalPages} />
        </CardContent>
      </Card>
    )}
    {isAdmin && accessLevel === 'full' && <>
      <Card><SectionHeader title="Recent clicks" section="clicks" isAdmin={isAdmin} /><CardContent><Table><TableHeader><TableRow><TableHead>Time</TableHead><TableHead>Type</TableHead><TableHead>IP address</TableHead><TableHead>Page</TableHead><TableHead>Clicked</TableHead></TableRow></TableHeader><TableBody>{clicks.rows.map((row) => <TableRow key={row.id}><TableCell>{formatDateTime(row.occurredAt).dateTime}</TableCell><TableCell>{row.type === 'ad_click' ? 'Advertisement' : 'Click'}</TableCell><TableCell>{row.ip}</TableCell><TableCell>{row.path}</TableCell><TableCell className="max-w-72 truncate">{row.target}</TableCell></TableRow>)}</TableBody></Table><Pagination basePath={basePath} params={params} pageKey="clicksPage" page={clicks.page} totalPages={clicks.totalPages} /></CardContent></Card>
      <Card><SectionHeader title="Wishlist activity" section="wishlist" isAdmin={isAdmin} /><CardContent>{wishlist.rows.length ? <Table><TableHeader><TableRow><TableHead>Time</TableHead><TableHead>User</TableHead><TableHead>Action</TableHead><TableHead>Product</TableHead></TableRow></TableHeader><TableBody>{wishlist.rows.map((row) => <TableRow key={row.id}><TableCell>{formatDateTime(row.occurredAt).dateTime}</TableCell><TableCell>{row.user}</TableCell><TableCell>{row.type === 'wishlist_add' ? 'Favorited' : 'Unfavorited'}</TableCell><TableCell>{row.target}</TableCell></TableRow>)}</TableBody></Table> : <p className="text-sm text-muted-foreground">No wishlist changes in this period.</p>}<Pagination basePath={basePath} params={params} pageKey="wishlistPage" page={wishlist.page} totalPages={wishlist.totalPages} /></CardContent></Card>
      <Card><SectionHeader title="Orders, coupons, and discount points" section="orders" isAdmin={isAdmin} /><CardContent><Table><TableHeader><TableRow><TableHead>Time</TableHead><TableHead>Customer</TableHead><TableHead>Order</TableHead><TableHead>Total</TableHead><TableHead>Coupon</TableHead><TableHead>Points used</TableHead></TableRow></TableHeader><TableBody>{orders.rows.map((order) => <TableRow key={order.id}><TableCell>{formatDateTime(order.createdAt).dateTime}</TableCell><TableCell>{order.user?.email || order.guestEmail || 'Anonymous guest'}</TableCell><TableCell className="font-mono text-xs">{order.id.slice(0, 8)}</TableCell><TableCell>{formatCurrency(order.totalPrice)}</TableCell><TableCell>{order.couponCode ? `${order.couponCode} (-${formatCurrency(order.couponDiscount)})` : 'None'}</TableCell><TableCell>{order.pointsRedeemed} (-{formatCurrency(order.pointsDiscount)})</TableCell></TableRow>)}</TableBody></Table><Pagination basePath={basePath} params={params} pageKey="ordersPage" page={orders.page} totalPages={orders.totalPages} /></CardContent></Card>
    </>}
    {accessLevel === 'full' && <>
      <div className="grid gap-4 lg:grid-cols-2">
        <ReviewRanking title="Top Users Reviewing" rows={data.reviewUsers} pageKey="reviewUsersPage" basePath={basePath} params={params} href={(row) => `/advertiser/reviews/users/${row.id}`} />
        <ReviewRanking title="Products with Most Reviews" rows={data.reviewProducts} pageKey="reviewProductsPage" basePath={basePath} params={params} href={(row) => `/advertiser/reviews/products/${row.id}`} />
      </div>
    </>}
  </div>;
}
