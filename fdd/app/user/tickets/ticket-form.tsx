'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { createSupportTicket } from '@/lib/actions/support-ticket.actions';

export default function TicketForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [isPending, startTransition] = useTransition();

  const submit = () => startTransition(async () => {
    const result = await createSupportTicket({ subject, message });
    if (!result.success) {
      toast.error(result.message);
      return;
    }
    toast.success(result.message);
    setOpen(false);
    setSubject('');
    setMessage('');
    router.push(`/user/tickets/${result.ticketId}`);
  });

  if (!open) return <Button onClick={() => setOpen(true)}>Create a ticket</Button>;

  return (
    <section className="space-y-4 border p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">New support ticket</h2>
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
      <label className="block text-sm font-medium">
        Subject
        <Input className="mt-2" value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={100} placeholder="Briefly describe the issue" />
        <span className="mt-1 block text-right text-xs text-muted-foreground">{subject.length}/100</span>
      </label>
      <label className="block text-sm font-medium">
        How can we help?
        <Textarea className="mt-2 min-h-36" value={message} onChange={(event) => setMessage(event.target.value)} maxLength={2000} placeholder="Include the details our support team will need." />
        <span className="mt-1 block text-right text-xs text-muted-foreground">{message.length}/2000</span>
      </label>
      <Button disabled={isPending || subject.trim().length < 3 || message.trim().length < 10} onClick={submit}>
        {isPending ? 'Creating…' : 'Submit ticket'}
      </Button>
    </section>
  );
}
