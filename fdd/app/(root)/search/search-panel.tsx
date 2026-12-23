'use client';

import Link from 'next/link';
import { isFootwearCategory, isCollection } from '@/lib/collection';
import { useRef, useState, useTransition, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { Card } from '@/components/ui/card';
import Pagination from '@/components/shared/pagination';
import { loadResults, type SearchFilters } from './results';

const prices = [
    {
        name: '$1 to $50',
        value:'1-50'
    },
    {
        name: '$51 to $100',
        value:'51-100'
    },
    {
        name: '$101 to $150',
        value:'101-150'
    },
    {
        name: '$151 to $200',
        value:'151-200'
    },
    {
        name: '$201 to $250',
        value:'201-250'
    },
    {
        name: '$251 to $300',
        value:'251-300'
    },
    {
        name: '$301 to $500',
        value:'301-500'
    },
    {
        name: '$501 to $1000',
        value:'501-1000'
    }
]

const ratings = [4,3,2,1]
const sortOrders = ['mixed', 'newest', 'popularity', 'lowest', 'highest', 'rating']
const defaults = {
  query: 'all', category: 'all', price: 'all', rating: 'all',
  color: 'all', style: 'all', gender: 'all', sort: 'mixed',
};

type Props = {
  initial: SearchFilters;
  results: Awaited<ReturnType<typeof loadResults>>;
  groups: { name: string; labels: string[] }[];
  children: ReactNode;
};

export default function SearchPanel({ initial, results, groups, children }: Props) {
  const footwear = isFootwearCategory(initial.category) ? initial.category : null;
  const collection = isCollection(initial.gender) ? initial.gender : null;
  const collectionLabel = collection === 'Kids' ? 'Kids’' : collection && `${collection}’s`;
  const [filters, setFilters] = useState(initial);
  const [products, setProducts] = useState(results);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState(false);
  const request = useRef(0);
  const grid = useRef<HTMLDivElement>(null);

  function update(change: Partial<SearchFilters>) {
    const next = { ...filters, page: 1, ...change };
    if (collection) next.gender = collection;
    if (footwear) next.category = footwear;
    const id = ++request.current;
    setFilters(next);
    setError(false);
    if (Object.entries(initial).every(([key, value]) => next[key as keyof SearchFilters] === value)) {
      setProducts(results);
      return;
    }
    startTransition(async () => {
      try {
        const result = await loadResults(next);
        if (id !== request.current) return;
        startTransition(() => setProducts(result));
      } catch {
        if (id === request.current) setError(true);
      }
    });
  }

  function option(field: 'category' | 'rating' | 'price' | 'sort', value: string, label: string) {
    return (
      <button
        type="button"
        aria-pressed={filters[field] === value}
        aria-controls="search-results"
        className="block cursor-pointer text-left hover:underline aria-pressed:font-bold"
        onClick={() => update(!collection && field === 'category' && value === 'all' ? defaults : { [field]: value })}
      >
        {label}
      </button>
    );
  }

  const active = (['query', 'category', 'rating', 'price', 'color', 'style', 'gender'] as const)
    .filter(field => !(footwear && field === 'category') && filters[field] && filters[field] !== 'all' && !(field === 'gender' && collection));

  return (
    <div className="grid md:grid-cols-5 md:gap-5">
      {footwear && <h1 className="mb-5 text-2xl font-semibold md:col-span-5 md:mb-0">{footwear}</h1>}
      <div className="filter-links">
        <Card className="gap-0 rounded-xl border p-4 text-base [overflow-wrap:anywhere]">
          <h2 className="mb-2 text-xl">Price</h2>
          <div className="space-y-1">
            {option('price', 'all', 'Any')}
            {prices.map(p => <div key={p.value}>{option('price', p.value, p.name)}</div>)}
          </div>
          {!footwear && <>
          <h2 className="mb-2 mt-8 text-xl">Department</h2>
          {option('category', 'all', collectionLabel ? `All ${collectionLabel.toLowerCase()} products` : 'Any')}
          {groups.map(({ name, labels }) => (
            <details key={name} className="group" open={labels.includes(initial.category)}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 py-2 font-semibold hover:underline [&::-webkit-details-marker]:hidden">
                {name}
                <ChevronDown aria-hidden className="size-4 shrink-0 transition-transform group-open:rotate-180" />
              </summary>
              <ul className="mb-2 space-y-1 border-l pl-3 text-sm">
                {labels.map(label => (
                  <li key={label} className="py-1">{option('category', label, label)}</li>
                ))}
              </ul>
            </details>
          ))}
          </>}
          <h2 className="mb-2 mt-8 text-xl">Customer Ratings</h2>
          <div className="space-y-1">
            {option('rating', 'all', 'Any')}
            {ratings.map(r => <div key={r}>{option('rating', String(r), r + ' Stars & Up')}</div>)}
          </div>
        </Card>
        {filters !== initial && (
          <button
            type="button"
            className="sticky bottom-3 z-10 mt-3 w-full rounded-md bg-primary p-3 text-primary-foreground shadow-md md:hidden"
            onClick={() => grid.current?.scrollIntoView()}
          >
            {pending ? 'Updating products…' : 'View results'}
          </button>
        )}
        {children}
      </div>
      <div ref={grid} id="search-results" className="min-w-0 scroll-mt-4 space-y-4 md:col-span-4">
        {!footwear && collection && <h1 className="text-2xl font-semibold">{collectionLabel} Collection</h1>}
        <div className="flex-between my-4 flex-wrap gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {active.map(field => (
              <span key={field}>
                <span className="capitalize">{field}</span>: {filters[field]}{field === 'rating' && ' stars and up'}
              </span>
            ))}
            {active.length > 0 && (
              <div className="flex min-w-0 items-baseline gap-2">
                <button type="button" className="shrink-0 cursor-pointer underline" onClick={() => update(defaults)}>Clear</button>
                <span className="text-sm text-muted-foreground">
                  If your search doesn’t show results, press Clear to clear the query.
                </span>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            Sort by
            {sortOrders.map(s => <div key={s}>{option('sort', s, s)}</div>)}
            {footwear && (
              <nav aria-label={`Shop ${footwear.toLowerCase()} by department`} className="flex flex-wrap gap-x-4 gap-y-2">
                {['all', 'Men', 'Women', 'Kids'].map(gender => {
                  const params = new URLSearchParams({ category: footwear });
                  if (gender !== 'all') params.set('gender', gender);
                  for (const field of ['query', 'price', 'rating', 'style', 'color', 'sort'] as const) {
                    if (filters[field] !== defaults[field]) params.set(field === 'query' ? 'q' : field, filters[field]);
                  }
                  return (
                    <Link key={gender} href={`/search?${params}`} scroll={false} prefetch={false}
                      aria-current={filters.gender === gender ? 'page' : undefined}
                      className="hover:underline aria-[current=page]:font-bold">
                      {gender === 'all' ? 'All' : gender}
                    </Link>
                  );
                })}
              </nav>
            )}
          </div>
        </div>
        <div role="status" className={pending || error ? '' : 'sr-only'}>
          {pending ? 'Updating products…' : error ? 'Could not load products.' : products.count + ' products on this page'}
        </div>
        {error ? (
          <button className="underline" onClick={() => update(filters)}>Try again</button>
        ) : (
          <>
            <div aria-busy={pending} className="grid grid-cols-1 gap-4 aria-busy:opacity-50 md:grid-cols-3">
              {products.cards}
              {!products.count && (
                <p className="col-span-full">
                  No products match these filters.{' '}
                  <button className="underline" onClick={() => update({ ...defaults, category: filters.category })}>
                    View all {filters.category === 'all' ? 'products' : filters.category}
                  </button>
                </p>
              )}
            </div>
            {products.totalPages > 1 && (
              <Pagination page={filters.page} totalPages={products.totalPages} onPageChange={page => {
                update({ page });
                grid.current?.scrollIntoView();
              }} />
            )}
          </>
        )}
      </div>
    </div>
  );
}
