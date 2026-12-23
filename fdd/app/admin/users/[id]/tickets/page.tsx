import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { prisma } from '@/db/prisma';
import { requireAdmin } from '@/lib/auth-guard';
import { markUserTicketsViewed } from '@/lib/actions/support-ticket.actions';
import { formatDateTime, formatId } from '@/lib/utils';
import TicketAdminForm from './ticket-admin-form';

export const metadata: Metadata = { title: 'Customer Support Tickets' };
const statusLabel = (status: string) => status === 'NO_SOLUTION' ? 'No solution' : status.charAt(0) + status.slice(1).toLowerCase();

export default async function AdminTicketsPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const user = await prisma.user.findUnique({ where: { id }, select: { id: true, name: true, email: true } });
  if (!user) notFound();
  await markUserTicketsViewed(id);
  const tickets = await prisma.supportTicket.findMany({ where: { userId: id }, orderBy: { createdAt: 'desc' } });

  return (
    <div className="space-y-6">
      <div>
        <Button nativeButton={false} variant="outline" size="sm" render={<Link href="/admin/users" />}>Back to users</Button>
        <h1 className="mt-4 h2-bold">Support tickets for {user.name}</h1>
        <p className="text-sm text-muted-foreground">{user.email}</p>
      </div>
      {tickets.length === 0 ? <p>No support tickets found.</p> : tickets.map((ticket) => (
        <article key={ticket.id} className="space-y-4 border p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h2 className="text-lg font-semibold">{ticket.subject}</h2><p className="text-xs text-muted-foreground">{formatId(ticket.id)} · Created {formatDateTime(ticket.createdAt).dateTime}</p></div>
            <Badge variant={ticket.status === 'RESOLVED' ? 'default' : ticket.status === 'NO_SOLUTION' ? 'destructive' : 'secondary'}>{statusLabel(ticket.status)}</Badge>
          </div>
          <div><h3 className="text-sm font-semibold">Customer request</h3><p className="mt-2 whitespace-pre-wrap text-sm">{ticket.message}</p></div>
          <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-3">
            <p>Viewed: {ticket.viewedAt ? formatDateTime(ticket.viewedAt).dateTime : 'Not viewed'}</p>
            <p>Responded: {ticket.respondedAt ? formatDateTime(ticket.respondedAt).dateTime : 'Not yet'}</p>
            <p>Closed: {ticket.resolvedAt ? formatDateTime(ticket.resolvedAt).dateTime : 'Open'}</p>
          </div>
          <TicketAdminForm ticketId={ticket.id} initialResponse={ticket.adminResponse || ''} initialStatus={ticket.status} />
        </article>
      ))}
    </div>
  );
}
