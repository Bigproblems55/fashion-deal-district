import { prisma } from '@/db/prisma';
import { requireAdmin } from '@/lib/auth-guard';
import { addIpBan, removeIpBan } from '@/lib/actions/ban.actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatDateTime } from '@/lib/utils';
import Pagination from '@/components/shared/pagination';

export default async function IpBansPage(props: { searchParams: Promise<{ page?: string }> }) {
  await requireAdmin();
  const { page: pageParam = '1' } = await props.searchParams;
  const page = Math.max(Number(pageParam) || 1, 1);
  const limit = 18;
  const [bans, dataCount] = await Promise.all([
    prisma.ipBan.findMany({ orderBy: { createdAt: 'desc' }, take: limit, skip: (page - 1) * limit }),
    prisma.ipBan.count(),
  ]);
  const totalPages = Math.ceil(dataCount / limit);
  return <div className="space-y-6">
    <div><h1 className="h2-bold">IP address bans</h1><p className="text-sm text-muted-foreground">Blocked addresses receive a 403 response across the storefront.</p></div>
    <form action={addIpBan} className="grid max-w-3xl gap-3 rounded-lg border p-4 sm:grid-cols-[1fr_2fr_auto]">
      <Input name="ipAddress" placeholder="IPv4 or IPv6 address" required />
      <Input name="reason" placeholder="Privacy or terms violation" />
      <Button type="submit" variant="destructive">Ban IP</Button>
    </form>
    <Table><TableHeader><TableRow><TableHead>IP address</TableHead><TableHead>Reason</TableHead><TableHead>Banned</TableHead><TableHead /></TableRow></TableHeader><TableBody>
      {bans.map((ban) => <TableRow key={ban.id}><TableCell className="font-mono">{ban.ipAddress}</TableCell><TableCell>{ban.reason || 'No reason provided'}</TableCell><TableCell>{formatDateTime(ban.createdAt).dateTime}</TableCell><TableCell><form action={removeIpBan.bind(null, ban.id)}><Button type="submit" variant="outline" size="sm">Unban</Button></form></TableCell></TableRow>)}
    </TableBody></Table>
    <Pagination page={page} totalPages={Math.max(totalPages, 1)} />
  </div>;
}
