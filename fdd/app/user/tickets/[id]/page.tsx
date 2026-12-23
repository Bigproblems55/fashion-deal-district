import AccountCard from '../../account-card';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { auth } from '@/auth';
import { prisma } from '@/db/prisma';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatDateTime, formatId } from '@/lib/utils';
import LiveRefresh from './live-refresh';

export const metadata: Metadata = { title: 'Support Ticket' };
const statusLabel = (status: string) => status === 'NO_SOLUTION' ? 'No solution' : status.charAt(0) + status.slice(1).toLowerCase();

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect('/sign-in');
  const { id } = await params;
  const ticket = await prisma.supportTicket.findFirst({ where: { id, userId: session.user.id } });
  if (!ticket) notFound();

  return (
    <AccountCard className="max-w-3xl [overflow-wrap:anywhere]">
      <LiveRefresh active={ticket.status === 'PENDING'} />
      <Button className="self-start" nativeButton={false} variant="outline" size="sm" render={<Link href="/user/tickets" />}>Back to tickets</Button>
      <section className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h1 className="text-2xl font-bold">{ticket.subject}</h1><p className="text-xs text-muted-foreground">Ticket {formatId(ticket.id)} · {formatDateTime(ticket.createdAt).dateTime}</p></div>
          <Badge variant={ticket.status === 'RESOLVED' ? 'default' : ticket.status === 'NO_SOLUTION' ? 'destructive' : 'secondary'}>{statusLabel(ticket.status)}</Badge>
        </div>
        <div><h2 className="text-sm font-semibold">Your request</h2><p className="mt-2 whitespace-pre-wrap text-sm">{ticket.message}</p></div>
        <div className="grid gap-3 border-t pt-4 text-sm sm:grid-cols-2">
          <p><span className="font-semibold">Viewed:</span> {ticket.viewedAt ? formatDateTime(ticket.viewedAt).dateTime : 'Not viewed yet'}</p>
          <p><span className="font-semibold">Last updated:</span> {formatDateTime(ticket.updatedAt).dateTime}</p>
        </div>
        <div className="bg-muted p-4">
          <h2 className="text-sm font-semibold">Support response</h2>
          <p className="mt-2 whitespace-pre-wrap text-sm">{ticket.adminResponse || 'Support has not responded yet.'}</p>
        </div>
        {ticket.status === 'PENDING' && <p className="text-xs text-muted-foreground">This page checks for updates every few seconds.</p>}
      </section>
    </AccountCard>
  );
}
