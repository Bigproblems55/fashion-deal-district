import AccountCard from '../account-card';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { prisma } from '@/db/prisma';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatDateTime, formatId } from '@/lib/utils';
import TicketForm from './ticket-form';

export const metadata: Metadata = { title: 'Support Tickets' };

const statusLabel = (status: string) => status === 'NO_SOLUTION' ? 'No solution' : status.charAt(0) + status.slice(1).toLowerCase();

export default async function TicketsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect('/sign-in?callbackUrl=/user/tickets');
  if (session.user.role === 'admin') redirect('/admin/overview');
  const tickets = await prisma.supportTicket.findMany({ where: { userId: session.user.id }, orderBy: { createdAt: 'desc' } });

  return (
    <AccountCard className="max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="h2-bold">Support tickets</h1>
          <p className="text-sm text-muted-foreground">Create a ticket and track when support views or responds to it.</p>
        </div>
        <TicketForm />
      </div>
      {tickets.length === 0 ? (
        <p className="border p-6 text-sm text-muted-foreground">You have not created any support tickets.</p>
      ) : (
        <div className="space-y-3">
          {tickets.map((ticket) => (
            <article key={ticket.id} className="flex flex-wrap items-center justify-between gap-4 border p-4">
              <div>
                <p className="font-semibold">{ticket.subject}</p>
                <p className="text-xs text-muted-foreground">{formatId(ticket.id)} · Created {formatDateTime(ticket.createdAt).dateTime}</p>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant={ticket.status === 'RESOLVED' ? 'default' : ticket.status === 'NO_SOLUTION' ? 'destructive' : 'secondary'}>{statusLabel(ticket.status)}</Badge>
                <Button nativeButton={false} variant="outline" size="sm" render={<Link href={`/user/tickets/${ticket.id}`} />}>View</Button>
              </div>
            </article>
          ))}
        </div>
      )}
    </AccountCard>
  );
}
