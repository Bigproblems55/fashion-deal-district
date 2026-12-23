import { Metadata } from 'next';
import { getAllUsers, deleteUser } from '@/lib/actions/user.actions';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatId } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import Pagination from '@/components/shared/pagination';
import { Badge } from '@/components/ui/badge';
import DeleteDialog from '@/components/shared/delete-dialog';
import { requireAdmin } from '@/lib/auth-guard';
import { setUserBan } from '@/lib/actions/ban.actions';

export const metadata: Metadata = {
  title: 'Admin Users',
};

const AdminUserPage = async (props: {
  searchParams: Promise<{
    page: string;
    query: string;
  }>;
}) => {
  await requireAdmin();

  const { page: pageParam = '1', query: searchText } = await props.searchParams;
  const page = Math.max(Number(pageParam) || 1, 1);

  const users = await getAllUsers({ page, query: searchText, limit: 18 });

  return (
    <div className='space-y-2'>
      <div className='flex items-center gap-3'>
        <h1 className='h2-bold'>Users</h1>
        {searchText && (
          <div>
            Filtered by <i>&quot;{searchText}&quot;</i>{' '}
            <Link href='/admin/users'>
              <Button variant='outline' size='sm'>
                Remove Filter
              </Button>
            </Link>
          </div>
        )}
      </div>
      <div className='overflow-x-auto'>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ID</TableHead>
              <TableHead>NAME</TableHead>
              <TableHead>EMAIL</TableHead>
              <TableHead>ROLE</TableHead>
              <TableHead>ACCESS</TableHead>
              <TableHead>FEEDBACK</TableHead>
              <TableHead>CONTACT FEEDBACK</TableHead>
              <TableHead>TICKETS</TableHead>
              <TableHead>FREQUENTLY VISITED PRODUCTS</TableHead>
              <TableHead>ACTIONS</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.data.map((user) => (
              <TableRow key={user.id}>
                <TableCell>{formatId(user.id)}</TableCell>
                <TableCell>{user.name}</TableCell>
                <TableCell>{user.email}</TableCell>
                <TableCell>
                  {user.role === 'user' ? (
                    <Badge variant='secondary'>User</Badge>
                  ) : (
                    <Badge variant='default'>Admin</Badge>
                  )}
                </TableCell>
                <TableCell>
                  {user.bannedAt ? <Badge variant="destructive">Banned</Badge> : <Badge variant="secondary">Allowed</Badge>}
                  {user.banReason && <p className="mt-1 max-w-48 text-xs text-muted-foreground">{user.banReason}</p>}
                </TableCell>
                <TableCell>
                  {user._count.feedback > 0 ? (
                    <Button nativeButton={false} variant="link" size="sm" render={<Link href={`/admin/users/${user.id}/feedback`} />}>
                      Yes ({user._count.feedback})
                    </Button>
                  ) : 'No'}
                </TableCell>
                <TableCell>
                  {user._count.contactFeedback > 0 ? (
                    <Button nativeButton={false} variant="link" size="sm" render={<Link href={`/admin/users/${user.id}/contact-feedback`} />}>
                      Contact feedback ({user._count.contactFeedback})
                    </Button>
                  ) : 'No contact feedback'}
                </TableCell>
                <TableCell>
                  {user._count.supportTickets > 0 ? (
                    <Button nativeButton={false} variant="link" size="sm" render={<Link href={`/admin/users/${user.id}/tickets`} />}>
                      Tickets ({user._count.supportTickets})
                    </Button>
                  ) : 'No tickets'}
                </TableCell>
                <TableCell>
                  {user._count.productViews > 0 ? (
                    <Button nativeButton={false} variant="link" size="sm" render={<Link href={`/admin/users/${user.id}/viewed-products`} />}>
                      {user._count.productViews} products ({user.totalProductViews} total views)
                    </Button>
                  ) : 'No products viewed'}
                </TableCell>
                <TableCell>
                  <form action={setUserBan.bind(null, user.id, !user.bannedAt)} className="mb-2 flex min-w-48 gap-2">
                    {!user.bannedAt && <input name="reason" className="h-8 min-w-0 rounded-md border bg-background px-2 text-xs" placeholder="Ban reason" required />}
                    <Button type="submit" variant={user.bannedAt ? 'outline' : 'destructive'} size="sm">{user.bannedAt ? 'Unban' : 'Ban'}</Button>
                  </form>
                  <Button
                    nativeButton={false}
                    variant='outline'
                    size='sm'
                    render={<Link href={`/admin/users/${user.id}`} />}
                  >
                    Edit
                  </Button>
                  <DeleteDialog id={user.id} action={deleteUser} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Pagination page={page} totalPages={Math.max(users.totalPages, 1)} />
      </div>
    </div>
  );
};

export default AdminUserPage;
