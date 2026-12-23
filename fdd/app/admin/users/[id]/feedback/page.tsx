import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { prisma } from '@/db/prisma';
import { requireAdmin } from '@/lib/auth-guard';
import { formatDateTime, formatId } from '@/lib/utils';

const sourceLabels: Record<string, string> = {
  search: 'Search engine', social: 'Social media', friend: 'Friend or family',
  advertisement: 'Advertisement', returning: 'Returning customer', other: 'Other',
};

export default async function UserFeedbackPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const user = await prisma.user.findUnique({
    where: { id },
    select: { name: true, email: true, feedback: { orderBy: { createdAt: 'desc' } } },
  });
  if (!user) notFound();

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <Button nativeButton={false} variant="link" className="px-0" render={<Link href="/admin/users" />}>← Back to users</Button>
        <h1 className="h2-bold">Feedback history</h1>
        <p className="text-sm text-muted-foreground">{user.name} · {user.email}</p>
      </div>
      {user.feedback.length === 0 ? <p>No feedback has been submitted.</p> : user.feedback.map((feedback) => (
        <section key={feedback.id} className="space-y-3 border p-6">
          <div className="flex flex-wrap justify-between gap-2">
            <h2 className="font-semibold">Order {formatId(feedback.orderId)}</h2>
            <span className="text-sm text-muted-foreground">{formatDateTime(feedback.createdAt).dateTime}</span>
          </div>
          <p><span className="font-medium">Found us through:</span> {sourceLabels[feedback.referralSource] ?? feedback.referralSource}</p>
          <p className="whitespace-pre-wrap"><span className="font-medium">Experience:</span> {feedback.experience || 'No response provided.'}</p>
          <p className="whitespace-pre-wrap"><span className="font-medium">Questions/comments/concerns:</span> {feedback.questions || 'No response provided.'}</p>
          <Button nativeButton={false} variant="outline" size="sm" render={<Link href={`/admin/orders/${feedback.orderId}/feedback`} />}>View order feedback</Button>
        </section>
      ))}
    </div>
  );
}
