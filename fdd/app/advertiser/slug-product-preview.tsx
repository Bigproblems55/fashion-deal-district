import slugify from 'slugify';
import SponsoredProductCard from '@/components/sponsored-product-card';
import { formatCurrency } from '@/lib/utils';

type Preview = {
  imageUrl: string;
  productName?: string;
  frame?: string | null;
  price?: string | null;
  requestedSlug?: string | null;
};

export default function SlugProductPreview({ imageUrl, productName, frame, price, requestedSlug }: Preview) {
  if (!imageUrl) return null;
  const slug = slugify(requestedSlug || '', { lower: true, strict: true });
  return (
    <div className="max-w-xs space-y-2">
      <p className="text-sm font-medium">Listing preview</p>
      <SponsoredProductCard
        preview
        product={{
          id: 'preview',
          productName: productName?.trim() || 'Product name',
          imageUrl,
          frame: frame || null,
          targetUrl: '',
        }}
        previewDetails={
          <div className="mt-1 space-y-1">
            {price && Number(price) > 0 && <p className="font-semibold">{formatCurrency(price)}</p>}
            {slug && <p className="break-all text-xs text-muted-foreground">/product/{slug}</p>}
          </div>
        }
      />
    </div>
  );
}
