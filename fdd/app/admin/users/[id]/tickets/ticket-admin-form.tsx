'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { updateSupportTicket } from '@/lib/actions/support-ticket.actions';

export default function TicketAdminForm({ ticketId, initialResponse, initialStatus }: { ticketId: string; initialResponse: string; initialStatus: string }) {
  const router = useRouter();
  const [adminResponse, setAdminResponse] = useState(initialResponse);
  const [status, setStatus] = useState(initialStatus as 'PENDING' | 'RESOLVED' | 'NO_SOLUTION');
  const [isPending, startTransition] = useTransition();

  const save = () => startTransition(async () => {
    const result = await updateSupportTicket({ ticketId, adminResponse, status });
    if (!result.success) {
      toast.error(result.message);
      return;
    }
    toast.success(result.message);
    router.refresh();
  });

  return (
    <div className="space-y-3 border-t pt-4">
      <label className="block text-sm font-medium">
        Admin response
        <Textarea className="mt-2 min-h-28" value={adminResponse} onChange={(event) => setAdminResponse(event.target.value)} maxLength={500} placeholder="Write a response for the customer." />
        <span className="mt-1 block text-right text-xs text-muted-foreground">{adminResponse.length}/500</span>
      </label>
      <label className="block text-sm font-medium">
        Status
        <select className="mt-2 h-10 w-full border bg-background px-3" value={status} onChange={(event) => setStatus(event.target.value as typeof status)}>
          <option value="PENDING">Pending</option>
          <option value="RESOLVED">Resolved</option>
          <option value="NO_SOLUTION">No solution</option>
        </select>
      </label>
      <Button disabled={isPending || (status !== 'PENDING' && adminResponse.trim().length === 0)} onClick={save}>{isPending ? 'Saving…' : 'Save response and status'}</Button>
    </div>
  );
}
