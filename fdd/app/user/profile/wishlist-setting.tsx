'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { updateWishlistPreference } from '@/lib/actions/wishlist.actions';

export default function WishlistSetting({ initialValue }: { initialValue: boolean }) {
  const [enabled, setEnabled] = useState(initialValue);
  const [pending, startTransition] = useTransition();
  const toggle = () => startTransition(async () => {
    const next = !enabled;
    const result = await updateWishlistPreference(next);
    if (!result.success) {
      toast.error(result.message);
      return;
    }
    setEnabled(next);
    toast.success(result.message);
  });

  return (
    <section className="space-y-3 border p-4">
      <h2 className="font-semibold">Favorites and wishlist</h2>
      <p className="text-sm text-muted-foreground">Show heart controls and your saved-product wishlist. Hidden items remain saved.</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant={enabled ? 'default' : 'outline'} disabled={pending} onClick={toggle}>
          {pending ? 'Saving...' : enabled ? 'Visible — turn off' : 'Hidden — turn on'}
        </Button>
        {enabled && <Button nativeButton={false} variant="outline" render={<Link href="/user/wishlist" />}>View wishlist</Button>}
      </div>
    </section>
  );
}
