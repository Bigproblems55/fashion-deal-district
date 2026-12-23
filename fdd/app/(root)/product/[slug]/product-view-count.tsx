'use client';

import { useEffect, useRef, useState } from 'react';
import { useAnalyticsConsent } from '@/components/cookie-preferences';
import { canTrackBrowser } from '@/lib/analytics-consent';
import { recordProductView } from '@/lib/actions/product-view.actions';

export default function ProductViewCount({
  productId,
  initialCount,
}: {
  productId: string;
  initialCount: number;
}) {
  const [viewCount, setViewCount] = useState(initialCount);
  const allowed = useAnalyticsConsent();
  const recorded = useRef(false);

  useEffect(() => {
    if (!allowed || !canTrackBrowser() || recorded.current) return;
    recorded.current = true;

    void recordProductView(productId)
      .then((result) => {
        if (result.showToUser) setViewCount(result.viewCount);
      })
      .catch(() => undefined);
  }, [productId, allowed]);

  if (viewCount < 1) return null;

  return (
    <div className="mb-2 text-center text-xs text-muted-foreground">
      You viewed this product {viewCount} {viewCount === 1 ? 'time' : 'times'}
    </div>
  );
}
