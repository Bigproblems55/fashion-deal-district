import { Star } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { prisma } from '@/db/prisma';
import { requireAdmin } from '@/lib/auth-guard';
import { formatDateTime } from '@/lib/utils';

const reasonLabels: Record<string, string> = {
  question: 'Question',
  complaint: 'Complaint',
  concern: 'Concern',
  comment: 'Comment',
  advertiser: 'Advertiser',
  technical: 'Technical Difficulty',
};

export default async function ContactFeedbackPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      name: true,
      email: true,
      contactFeedback: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!user) notFound();

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <Button nativeButton={false} variant="link" className="px-0" render={<Link href="/admin/users" />}>← Back to users</Button>
        <h1 className="h2-bold">Contact feedback</h1>
        <p className="text-sm text-muted-foreground">{user.name} · {user.email}</p>
      </div>

      {user.contactFeedback.length === 0 ? <p>No contact feedback has been submitted.</p> : user.contactFeedback.map((feedback) => (
        <section key={feedback.id} className="space-y-3 border p-6">
          <div className="flex flex-wrap justify-between gap-2">
            <h2 className="font-semibold">{feedback.reason ? reasonLabels[feedback.reason] ?? feedback.reason : 'No reason selected'}</h2>
            <span className="text-sm text-muted-foreground">{formatDateTime(feedback.createdAt).dateTime}</span>
          </div>
          <div className="flex items-center gap-1" aria-label={`${feedback.rating} out of 5 stars`}>
            {[1, 2, 3, 4, 5].map((value) => (
              <Star key={value} className={`size-5 ${value <= feedback.rating ? 'fill-yellow-400 text-yellow-500' : 'text-muted-foreground'}`} />
            ))}
          </div>
          <p className="whitespace-pre-wrap">{feedback.message}</p>
        </section>
      ))}
    </div>
  );
}
