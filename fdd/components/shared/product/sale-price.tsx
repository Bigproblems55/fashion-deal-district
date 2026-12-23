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
      <Badge className="border-green-700 bg-green-600 text-white">Sale</Badge>
      <span className="text-sm font-medium text-red-600 line-through decoration-2">{formatCurrency(original)}</span>
      <span className="text-xl font-bold text-green-700">{formatCurrency(sale)}</span>
    </span>
  );
}
