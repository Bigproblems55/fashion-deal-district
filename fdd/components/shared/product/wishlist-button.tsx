'use client';
import { canTrackBrowser } from '@/lib/analytics-consent';

import { useState, useTransition } from 'react';
import { Heart, Loader } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { toggleWishlistItem } from '@/lib/actions/wishlist.actions';

export default function WishlistButton({ productId, initialValue, signedIn, enabled, className }: {
  productId: string;
  initialValue: boolean;
  signedIn: boolean;
  enabled: boolean;
  className?: string;
}) {
  const [isWishlisted, setIsWishlisted] = useState(initialValue);
  const [pending, startTransition] = useTransition();
  if (signedIn && !enabled) return null;

  const toggle = () => {
    if (!signedIn) {
      toast.error('Please sign in to use your wishlist');
      return;
    }
    startTransition(async () => {
      const result = await toggleWishlistItem(productId, canTrackBrowser());
      if (!result.success) {
        toast.error(result.message);
        return;
      }
      setIsWishlisted(result.isWishlisted);
      toast.success(result.message);
    });
  };

  return (
    <Button type="button" variant="outline" size="icon" disabled={pending} onClick={toggle}
      className={className} aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
      title={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}>
      {pending ? <Loader className="size-4 animate-spin" /> : <Heart className={`size-5 ${isWishlisted ? 'fill-red-500 text-red-500' : ''}`} />}
    </Button>
  );
}
