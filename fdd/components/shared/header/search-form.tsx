'use client';

import { useEffect, useRef, useState } from 'react';
import { SearchIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type Suggestion = { label: string; type: string };

export default function SearchForm({ categories }: { categories: string[] }) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    const value = query.trim();
    if (value.length < 2) return;
    const timeout = window.setTimeout(async () => {
      request.current?.abort();
      request.current = new AbortController();
      try {
        const response = await fetch(`/api/products/suggestions?q=${encodeURIComponent(value)}`, { signal: request.current.signal });
        if (response.ok) setSuggestions(await response.json());
      } catch (error) {
        if (!(error instanceof DOMException && error.name === 'AbortError')) setSuggestions([]);
      }
    }, 200);
    return () => window.clearTimeout(timeout);
  }, [query]);

  return <form action="/search" method="GET" className="relative">
    <div className="flex w-full max-w-sm items-center space-x-2">
      <Select name="category" defaultValue="all">
        <SelectTrigger className="w-[180px]"><SelectValue placeholder="All" /></SelectTrigger>
        <SelectContent><SelectItem value="all">All</SelectItem>{categories.map((category) => <SelectItem key={category} value={category}>{category}</SelectItem>)}</SelectContent>
      </Select>
      <div className="relative flex-1">
        <Input name="q" type="search" value={query} onChange={(event) => { const value = event.target.value; setQuery(value); if (value.trim().length < 2) setSuggestions([]); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => window.setTimeout(() => setOpen(false), 150)} placeholder="Search..." autoComplete="off" aria-label="Search products" aria-expanded={open && suggestions.length > 0} className="md:w-[100px] lg:w-[300px]" />
        {open && suggestions.length > 0 && <ul className="absolute z-50 mt-1 max-h-72 w-full overflow-auto border bg-popover shadow-lg" role="listbox">{suggestions.map((suggestion) => <li key={`${suggestion.type}-${suggestion.label}`}><button type="button" className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-muted" onMouseDown={() => { setQuery(suggestion.label); setOpen(false); }}><span>{suggestion.label}</span><span className="text-xs capitalize text-muted-foreground">{suggestion.type}</span></button></li>)}</ul>}
      </div>
      <Button type="submit" aria-label="Search"><SearchIcon /></Button>
    </div>
  </form>;
}
