'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { withdrawAd } from '@/lib/actions/ad-withdrawal.actions';

export default function TakeDownAd({
  id,
  kind,
  name,
}: Parameters<typeof withdrawAd>[0] & { name: string }) {
  const [confirm, setConfirm] = useState(false);
  const [busy, start] = useTransition();
  const router = useRouter();
  if (!confirm)
    return (
      <Button
        type="button"
        variant="outline"
        className="mt-3"
        onClick={() => setConfirm(true)}
      >
        Take down ad
      </Button>
    );
  return (
    <div className="mt-3 space-y-3 rounded-md border bg-muted/40 p-4 text-sm">
      <p className="font-medium">Take down {name}?</p>
      <p>
        This ad will disappear from the store immediately. Your replacement will
        stay offline until an admin approves it.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="destructive"
          disabled={busy}
          onClick={() =>
            start(async () => {
              try {
                const result = await withdrawAd({ kind, id });
                if (!result.success) {
                  toast.error(result.message);
                  return;
                }
                toast.success(result.message);
                router.refresh();
              } catch {
                toast.error(
                  'Unable to confirm the change. Refresh to check the ad.',
                );
              }
            })
          }
        >
          {busy ? 'Taking down…' : 'Confirm takedown'}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => setConfirm(false)}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}
