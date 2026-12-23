'use client';

import { useActionState } from 'react';
import { updateMonthlyBudget } from '@/lib/actions/advertiser.actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function MonthlyBudgetForm({ budget }: { budget: number }) {
  const [state, action, pending] = useActionState(updateMonthlyBudget, { success: false, message: '' });

  return (
    <form action={action} className="space-y-2">
      <div className="flex items-end gap-3">
        <label className="min-w-0 flex-1 text-xs font-medium text-muted-foreground" htmlFor="advertisingBudget">
          Amount per month
          <div className="relative mt-1">
            <span className="pointer-events-none absolute inset-y-0 left-1 flex items-center text-lg font-bold">$</span>
            <Input
              className="pl-5 text-2xl font-bold"
              defaultValue={budget.toFixed(2)}
              id="advertisingBudget"
              inputMode="decimal"
              max="1000000"
              min="0.01"
              name="advertisingBudget"
              required
              step="0.01"
              type="number"
            />
          </div>
        </label>
        <Button disabled={pending} size="sm" type="submit">{pending ? 'Saving…' : 'Save'}</Button>
      </div>
      {state.message && (
        <p aria-live="polite" className={`text-xs ${state.success ? 'text-muted-foreground' : 'text-destructive'}`}>
          {state.message}
        </p>
      )}
    </form>
  );
}
