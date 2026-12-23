import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export default function AccountCard({ children, className }: React.ComponentProps<typeof Card>) {
  return (
    <Card className={cn('mx-auto w-full gap-5 rounded-xl border p-4 text-base sm:p-6', className)}>
      {children}
    </Card>
  );
}
