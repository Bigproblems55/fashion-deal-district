'use client';

import { FormEvent, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formUrlQuery } from '@/lib/utils';

export default function HistoryPagination({ page, totalPages }: { page: number; totalPages: number }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [requestedPage, setRequestedPage] = useState(String(page));

  const goToPage = (value: number) => {
    const safePage = Math.min(totalPages, Math.max(1, Math.trunc(value) || 1));
    setRequestedPage(String(safePage));
    router.push(formUrlQuery({ params: searchParams.toString(), key: 'page', value: String(safePage) }));
  };

  const submitPage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    goToPage(Number(requestedPage));
  };

  return (
    <div className="flex flex-wrap items-center justify-center gap-2 py-4">
      <Button variant="outline" disabled={page <= 1} onClick={() => goToPage(page - 1)}>Previous</Button>
      <form onSubmit={submitPage} className="flex items-center gap-2">
        <label htmlFor="history-page" className="text-sm">Page</label>
        <Input
          id="history-page"
          aria-label="History page number"
          type="number"
          min={1}
          max={totalPages}
          value={requestedPage}
          onChange={(event) => setRequestedPage(event.target.value)}
          className="w-20"
        />
        <span className="text-sm text-muted-foreground">of {totalPages}</span>
        <Button type="submit" variant="secondary">Go</Button>
      </form>
      <Button variant="outline" disabled={page >= totalPages} onClick={() => goToPage(page + 1)}>Next</Button>
    </div>
  );
}
