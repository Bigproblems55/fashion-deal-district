export function searchTerm(path: string, supplied?: unknown) {
  const [pathname, query] = path.split('?', 2);
  if (pathname !== '/search' && pathname !== '/search/') return null;
  const params = new URLSearchParams(query);
  const term =
    (typeof supplied === 'string' && supplied.trim()) ||
    params.get('q')?.trim() ||
    params.get('query')?.trim();
  return term && term !== 'all' ? term.slice(0, 200) : null;
}
