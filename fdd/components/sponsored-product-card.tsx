import Image from 'next/image';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

export type SponsoredProductDisplay = {
  id: string;
  productName: string;
  imageUrl: string;
  targetUrl: string;
  frame: string | null;
};

const framePaths: Record<string, string> = {
  frameAD1: '/images/frame1.webp',
  framead2: '/images/frame2.webp',
};

export default function SponsoredProductCard({ product, preview = false, previewDetails }: { product: SponsoredProductDisplay; preview?: boolean; previewDetails?: React.ReactNode }) {
  const framePath = product.frame ? framePaths[product.frame] : null;
  const contents = (
    <Card className={`relative w-full max-w-sm overflow-hidden border-primary/40 shadow-lg ${preview ? "" : "max-md:flex-row max-md:items-center max-md:gap-0 max-md:py-3"}`}>
      <span className="absolute left-2 top-2 z-20 rounded bg-background/90 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Sponsored</span>
      <CardHeader className={preview ? "p-0" : "p-0 max-md:w-28 max-md:shrink-0"}>
        <div className="relative aspect-[4/5] w-full bg-muted/20">
          <Image src={product.imageUrl} alt={product.productName} fill className={framePath ? 'object-contain p-[12%]' : 'object-contain p-4'} unoptimized />
          {framePath && <Image src={framePath} alt="" fill data-sponsored-frame="" className="pointer-events-none z-10 h-full w-full object-fill" aria-hidden="true" />}
        </div>
      </CardHeader>
      <CardContent className="p-4">
        <h2 className="text-sm font-bold">{product.productName}</h2>
        {preview && previewDetails ? previewDetails : (
          <p className="mt-1 text-xs text-muted-foreground">Visit advertiser</p>
        )}
      </CardContent>
    </Card>
  );

  if (preview) return contents;
  return <a href={product.targetUrl} target="_blank" rel="noopener noreferrer sponsored" aria-label={`View sponsored product: ${product.productName}`}>{contents}</a>;
}
