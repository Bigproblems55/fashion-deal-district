'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { updateProductPrice } from '@/lib/actions/product.actions';
import { updateProductBrandPrice } from '@/lib/actions/catalog-pricing.actions';
import { formatCurrency } from '@/lib/utils';

export default function ProductPriceControl({ productId, price, brand = false }: { productId: string; price: string | number | null; brand?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [isPending, startTransition] = useTransition();
  const label = brand ? 'Brand Price' : 'Price';

  const save = () => startTransition(async () => {
    const result = brand
      ? await updateProductBrandPrice({ productId, price: value })
      : await updateProductPrice({ productId, price: Number(value) });
    if (!result.success) {
      toast.error(result.message);
      return;
    }
    toast.success(result.message);
    setOpen(false);
    router.refresh();
  });

  return (
    <div className="min-w-40 space-y-2">
      <Button variant="outline" size="sm" aria-label={`Edit ${label}`} onClick={() => {
        if (!open) setValue(price == null ? '' : Number(price).toFixed(2));
        setOpen(!open);
      }}>
        {price == null ? 'Set Brand Price' : formatCurrency(price)}
      </Button>
      {open && (
        <form className="space-y-2 border bg-background p-3 text-left" onSubmit={(event) => { event.preventDefault(); save(); }}>
          <label className="block text-xs font-medium">
            {label}
            <Input className="mt-1" type="number" min="0.01" step="0.01" value={value} onChange={(event) => setValue(event.target.value)} />
          </label>
          {brand && <p className="text-xs text-muted-foreground">Leave blank to use Price.</p>}
          <Button type="submit" size="sm" disabled={isPending || (!brand && Number(value) <= 0)}>
            {isPending ? 'Saving…' : 'Save price'}
          </Button>
        </form>
      )}
    </div>
  );
}
