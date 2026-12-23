import AccountCard from '../account-card';
import { Metadata } from 'next';
import Link from 'next/link';
import { getMyFinancialHistory } from '@/lib/actions/order.actions';
import { formatCurrency, formatDateTime, formatId } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import HistoryPagination from './history-pagination';

export const metadata: Metadata = { title: 'Order history' };

const signedMoney = (amount: number) => `${amount > 0 ? '+' : ''}${formatCurrency(amount)}`;
const signedPoints = (amount: number) => `${amount > 0 ? '+' : ''}${amount} pts`;

const OrdersPage = async (props: { searchParams: Promise<{ page?: string }> }) => {
  const { page: requestedPage } = await props.searchParams;
  const history = await getMyFinancialHistory({ page: Number(requestedPage) || 1 });

  return (
    <AccountCard>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h2-bold">Order and financial history</h1>
          <p className="text-sm text-muted-foreground">
            Payments, account credits, refunds, and discount-point activity in one place.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-muted px-4 py-3 text-sm">
            <span className="block text-xs text-muted-foreground">Points balance</span>
            <span className="font-semibold">{history.pointsBalance} pts</span>
          </div>
          <div className="bg-muted px-4 py-3 text-sm">
            <span className="block text-xs text-muted-foreground">Account credit</span>
            <span className="font-semibold">{formatCurrency(history.accountCreditBalance)}</span>
          </div>
        </div>
      </div>

      <section className="rounded-lg border p-4 text-sm">
        <h2 className="mb-1 font-semibold">When will my order ship?</h2>
        <p>We have 30 calendar days from payment to ship your order. “Order complete” means we received payment. Your status changes to “Shipped” when we post a tracking number in your order details. If there’s no tracking number by the deadline, open your order to cancel for a full refund or allow one more 30-day period from the day you choose to wait. If the extended deadline passes without tracking, you can request a full refund again.</p>
      </section>

      <div className="overflow-x-auto border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Transaction</TableHead>
              <TableHead>Order</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Money</TableHead>
              <TableHead className="text-right">Points</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {history.data.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">No history yet.</TableCell></TableRow>
            ) : history.data.map((entry) => (
              <TableRow key={entry.id}>
                <TableCell className="whitespace-nowrap">{formatDateTime(entry.occurredAt).dateTime}</TableCell>
                <TableCell>
                  <span className="font-medium">{entry.description}</span>
                  <span className="block text-xs text-muted-foreground">{entry.category.replaceAll('_', ' ')}</span>
                </TableCell>
                <TableCell>
                  {entry.orderId ? (
                    <Button nativeButton={false} variant="link" className="h-auto p-0" render={<Link href={`/order/${entry.orderId}`} />}>
                      {formatId(entry.orderId)}
                    </Button>
                  ) : '—'}
                </TableCell>
                <TableCell>{entry.orderId && entry.category === 'PAYMENT' ? (
                  <Link className="underline underline-offset-4" href={`/order/${entry.orderId}`}>{entry.status}</Link>
                ) : entry.status}</TableCell>
                <TableCell className={`text-right font-medium ${entry.moneyAmount && entry.moneyAmount > 0 ? 'text-green-700 dark:text-green-400' : ''}`}>
                  {entry.moneyAmount === null ? '—' : signedMoney(entry.moneyAmount)}
                </TableCell>
                <TableCell className={`text-right font-medium ${entry.pointsAmount && entry.pointsAmount > 0 ? 'text-green-700 dark:text-green-400' : ''}`}>
                  {entry.pointsAmount === null ? '—' : signedPoints(entry.pointsAmount)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
        <span>{history.totalEntries} transaction{history.totalEntries === 1 ? '' : 's'}</span>
        <HistoryPagination page={history.page} totalPages={history.totalPages} />
      </div>
    </AccountCard>
  );
};

export default OrdersPage;
