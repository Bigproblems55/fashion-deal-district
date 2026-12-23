'use client';

import { canTrackBrowser } from '@/lib/analytics-consent';
import { useEffect, useRef } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

type ReportStatus = (message: string) => void;

function record(payload: Record<string, unknown>, report?: ReportStatus) {
  if (!canTrackBrowser()) return;
  const body = JSON.stringify(payload);
  if (
    payload.type === 'ad_impression' &&
    navigator.sendBeacon?.(
      '/api/analytics',
      new Blob([body], { type: 'application/json' }),
    )
  )
    return;
  void fetch('/api/analytics', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
    keepalive: true,
  })
    .then((response) => {
      const status =
        response.headers.get('x-click') ?? response.headers.get('x-page-view');
      if (status === 'admin')
        return report?.('Admin visits are excluded from customer analytics.');
      if (status === 'privacy')
        return report?.('The server received a privacy opt-out.');
      if (status !== 'recorded')
        return report?.(
          'The server did not confirm this visit (HTTP ' +
            response.status +
            ').',
        );
      report?.('This page view was saved.');
      if (!('BroadcastChannel' in window)) return;
      // Notify other tabs only after the database transaction has committed.
      const channel = new BroadcastChannel('storefront-reports');
      channel.postMessage('refresh');
      channel.close();
    })
    .catch(() =>
      report?.('The analytics request failed or was blocked by the browser.'),
    );
}

export default function AnalyticsTracker({ report }: { report: ReportStatus }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const previousUrl = useRef<string | null>(null);
  const queryString = ['/verify-email', '/reset-password'].includes(pathname) ? '' : searchParams.toString();

  useEffect(() => {
    const url = `${pathname}${queryString ? `?${queryString}` : ''}`;
    const currentUrl = new URL(url, window.location.origin).href;
    if (previousUrl.current === currentUrl) return;
    report('Waiting for the server to confirm this visit.');
    const referrer = previousUrl.current || document.referrer || null;
    previousUrl.current = currentUrl;
    record(
      {
        type: 'page_view',
        path: url,
        pageTitle: document.title,
        referrer,
        searchQuery: pathname === '/search' ? searchParams.get('q') : null,
      },
      (message) => {
        if (previousUrl.current === currentUrl) report(message);
      },
    );
  }, [pathname, queryString, searchParams, report]);

  useEffect(() => {
    if (!('IntersectionObserver' in window)) return;
    const seen = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const image = entry.target as HTMLImageElement;
          const id = image.dataset.campaignId;
          if (
            !id ||
            seen.has(id) ||
            !entry.isIntersecting ||
            entry.intersectionRatio < 0.5 ||
            document.hidden ||
            !image.naturalWidth ||
            !canTrackBrowser()
          )
            continue;
          seen.add(id);
          observer.unobserve(image);
          record({ type: 'ad_impression', path: pathname, target: id });
        }
      },
      { threshold: 0.5 },
    );
    const observe = () => {
      if (document.hidden) return;
      document
        .querySelectorAll<HTMLImageElement>('img[data-campaign-id]')
        .forEach((image) => {
          if (!image.naturalWidth || seen.has(image.dataset.campaignId!))
            return;
          observer.unobserve(image);
          observer.observe(image);
        });
    };
    const onLoad = (event: Event) => {
      if (
        event.target instanceof HTMLImageElement &&
        event.target.dataset.campaignId
      )
        observe();
    };
    observe();
    document.addEventListener('load', onLoad, true);
    document.addEventListener('visibilitychange', observe);
    return () => {
      observer.disconnect();
      document.removeEventListener('load', onLoad, true);
      document.removeEventListener('visibilitychange', observe);
    };
  }, [pathname, queryString]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const element = (event.target as Element | null)?.closest(
        'a,button,[data-analytics-target]',
      );
      if (!element || element.closest('[data-cookie-controls]')) return;
      const target =
        element.getAttribute('data-ad-id') ||
        element.getAttribute('data-analytics-target') ||
        element.getAttribute('aria-label') ||
        element.textContent?.trim() ||
        element.getAttribute('href');
      if (!target) return;
      record({
        type: element.hasAttribute('data-ad-id') ? 'ad_click' : 'click',
        path: window.location.pathname,
        target,
      });
    };
    // Capture the product link before client navigation changes the page.
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  return null;
}
