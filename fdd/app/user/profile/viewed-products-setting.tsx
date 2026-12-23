'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { updateViewedProductsPreference } from '@/lib/actions/product-view.actions';

export default function ViewedProductsSetting({ initialValue }: { initialValue: boolean }) {
  const [enabled, setEnabled] = useState(initialValue);
  const [pending, startTransition] = useTransition();

  const toggle = () => startTransition(async () => {
    const next = !enabled;
    const result = await updateViewedProductsPreference(next);
    if (!result.success) {
      toast.error(result.message);
      return;
    }
    setEnabled(next);
    toast.success(result.message);
  });

  return (
    <section className="space-y-3 border p-4">
      <h2 className="font-semibold">Frequently viewed products</h2>
      <p className="text-sm text-muted-foreground">
        Show your product-view counts and personal viewing history. Administrators retain access to fraud and support analytics.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant={enabled ? 'default' : 'outline'} disabled={pending} onClick={toggle}>
          {pending ? 'Saving...' : enabled ? 'Visible — turn off' : 'Hidden — turn on'}
        </Button>
        {enabled && <Button nativeButton={false} variant="outline" render={<Link href="/user/viewed-products" />}>View history</Button>}
      </div>
    </section>
  );
}
