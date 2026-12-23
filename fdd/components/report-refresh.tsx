'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function ReportRefresh() {
  const router = useRouter();
  useEffect(() => {
    // Returning from a storefront tab can restore a cached dashboard before
    // the last page view has finished writing.
    let timer: ReturnType<typeof setTimeout>;
    function refresh() {
      clearTimeout(timer);
      if (!document.hidden) timer = setTimeout(() => router.refresh(), 1000);
    }
    function restore(event: PageTransitionEvent) {
      if (event.persisted) refresh();
    }
    const channel =
      'BroadcastChannel' in window
        ? new BroadcastChannel('storefront-reports')
        : null;
    if (channel) channel.onmessage = refresh;
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    window.addEventListener('pageshow', restore);
    return () => {
      clearTimeout(timer);
      channel?.close();
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('pageshow', restore);
    };
  }, [router]);
  return null;
}
