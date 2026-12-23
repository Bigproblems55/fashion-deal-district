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

export default async function OrderFeedbackPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const feedback = await prisma.orderFeedback.findUnique({
    where: { orderId: id },
    include: { user: { select: { name: true, email: true } } },
  });
  if (!feedback) notFound();

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Button nativeButton={false} variant="link" className="px-0" render={<Link href="/admin/orders" />}>← Back to orders</Button>
        <h1 className="h2-bold">Order feedback</h1>
        <p className="text-sm text-muted-foreground">Order {formatId(feedback.orderId)} · {feedback.user.name} ({feedback.user.email}) · {formatDateTime(feedback.createdAt).dateTime}</p>
      </div>
      <section className="space-y-5 border p-6">
        <div><h2 className="text-sm font-semibold uppercase">How they heard about us</h2><p className="mt-1">{sourceLabels[feedback.referralSource] ?? feedback.referralSource}</p></div>
        <div><h2 className="text-sm font-semibold uppercase">Experience feedback</h2><p className="mt-1 whitespace-pre-wrap">{feedback.experience || 'No response provided.'}</p></div>
        <div><h2 className="text-sm font-semibold uppercase">Questions, comments, or concerns</h2><p className="mt-1 whitespace-pre-wrap">{feedback.questions || 'No response provided.'}</p></div>
      </section>
    </div>
  );
}
