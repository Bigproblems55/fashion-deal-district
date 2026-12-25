import { Badge } from '@/components/ui/badge';
import { formatCurrency } from '@/lib/utils';
import { cn } from '@/lib/utils';

export default function SalePrice({ price, salePrice, className }: { price: string | number; salePrice?: string | number | null; className?: string }) {
  const original = Number(price);
  const sale = salePrice == null ? null : Number(salePrice);
  const onSale = sale !== null && sale > 0 && sale < original;

  if (!onSale) return <span className={cn('text-xl font-semibold', className)}>{formatCurrency(original)}</span>;

  return (
    <span className={cn('inline-flex flex-wrap items-center gap-2', className)}>
      <Badge className="rounded-none border-red-700 bg-red-700 text-white">Sale</Badge>
      <span className="text-sm font-medium text-muted-foreground line-through">{formatCurrency(original)}</span>
      <span className="text-xl font-bold text-red-600">{formatCurrency(sale)}</span>
    </span>
  );
}
