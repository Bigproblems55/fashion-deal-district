'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { updateProductSale } from '@/lib/actions/product.actions';
import { formatCurrency } from '@/lib/utils';

export default function ProductSaleControl({ productId, price, salePrice }: { productId: string; price: string | number; salePrice?: string | number | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [original, setOriginal] = useState(Number(price).toFixed(2));
  const [sale, setSale] = useState(salePrice == null ? '0.00' : Number(salePrice).toFixed(2));
  const [isPending, startTransition] = useTransition();
  const activeSale = Number(sale) > 0;

  const save = () => startTransition(async () => {
    const result = await updateProductSale({ productId, originalPrice: Number(original), salePrice: Number(sale) });
    if (!result.success) {
      toast.error(result.message);
      return;
    }
    toast.success(result.message);
    setOpen(false);
    router.refresh();
  });

  return (
    <div className="min-w-52 space-y-2">
      <Button variant={activeSale ? 'default' : 'outline'} size="sm" onClick={() => setOpen((value) => !value)}>
        {activeSale ? (
          <>
            <s>{formatCurrency(original)}</s>
            <strong>{formatCurrency(sale)}</strong>
          </>
        ) : formatCurrency(original)}
      </Button>
      {open && (
        <form className="space-y-2 border bg-background p-3 text-left" onSubmit={(event) => { event.preventDefault(); save(); }}>
          <label className="block text-xs font-medium">Original price<Input className="mt-1" type="number" min="0.01" step="0.01" value={original} onChange={(event) => setOriginal(event.target.value)} /></label>
          <label className="block text-xs font-medium">Sale price<Input className="mt-1" type="number" min="0" step="0.01" value={sale} onChange={(event) => setSale(event.target.value)} /></label>
          <p className="text-xs text-muted-foreground">Enter 0 to update the original price and remove the sale.</p>
          <Button type="submit" size="sm" disabled={isPending || Number(original) <= 0 || Number(sale) < 0 || (Number(sale) >= Number(original) && Number(sale) !== 0)}>
            {isPending ? 'Saving…' : 'Save price'}
          </Button>
        </form>
      )}
    </div>
  );
}
