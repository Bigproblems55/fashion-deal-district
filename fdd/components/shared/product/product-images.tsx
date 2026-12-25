'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useProductVariant } from './product-variant-context';

function Preview({ src, label, className }: { src: string; label: string; className: string }) {
  return (
    <Image src={src} alt={label} width={1600} height={1600}
      loading="eager"
      className={className} />
  );
}

export default function ProductImages({ images, frame }: {
  images: string[];
  frame?: string | null;
}) {
  const [photo, setPhoto] = useState(images[0]);
  const preview = useRef<HTMLDivElement>(null);
  const context = useProductVariant();
  const styles = context?.styles ?? [];
  const styleImages = styles.map(style => style.image);
  const details = [...new Set(images.filter(src => src && !styleImages.includes(src)))];
  const selected = photo || images[0];
  if (!selected) return null;
  const missing = styles[styleImages.indexOf(selected)]?.photoUnavailable;
  const previewSrc = missing ? images[0] : selected;
  const caption = missing ? label(selected) + ' · Style photo unavailable. Showing the main photo.' : label(selected);

  function label(src: string) {
    const index = styleImages.indexOf(src);
    if (index < 0) return src === images[0] ? 'Main photo' : 'Detail photo ' + (details.indexOf(src) + 1);
    return ['Style ' + (index + 1), styles[index].name].filter(Boolean).join(' · ');
  }

  function view(src: string) {
    setPhoto(src);
    const bounds = preview.current?.getBoundingClientRect();
    if (bounds && (bounds.top < 0 || bounds.bottom > window.innerHeight)) {
      preview.current?.scrollIntoView({ block: 'start' });
    }
  }

  function thumbnails(title: string, sources: string[]) {
    if (!sources.length) return null;
    return (
      <div role="group" aria-label={title} className="space-y-2">
        <h2 className="text-sm font-semibold">{title}</h2>
        <div className="flex flex-wrap gap-2">
          {sources.map(src => (
            <button key={src} type="button" onClick={() => view(src)}
              aria-label={`View ${label(src).toLowerCase()}`}
              aria-pressed={selected === src}
              className={cn('overflow-hidden rounded-sm border-2 hover:border-orange-600 focus-visible:ring-2 focus-visible:ring-orange-500',
                selected === src ? 'border-orange-500' : 'border-transparent')}
            >
              {!styles[styleImages.indexOf(src)]?.photoUnavailable && (
                <Image src={src} alt="" width={100} height={100} className="h-24 w-24 object-contain" />
              )}
              <span className="block w-24 py-1 text-xs font-medium wrap-anywhere">{label(src)}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const framePath = frame === 'frameAD1' ? '/images/frame1.webp' : frame === 'framead2' ? '/images/frame2.webp' : null;
  return (
    <div className="space-y-4">
      <div ref={preview} className="scroll-mt-3 space-y-2">
        <Dialog>
          <DialogTrigger className="relative block w-full cursor-zoom-in" aria-label={`Enlarge ${label(selected).toLowerCase()}`}>
            <Preview key={selected} src={previewSrc} label={caption}
              className={cn('aspect-square max-h-[65dvh] w-full object-contain', framePath && 'p-[12%]')} />
            {framePath && <Image src={framePath} alt="" fill data-sponsored-frame="" sizes="(min-width: 768px) 40vw, 100vw" className="pointer-events-none object-fill" />}
          </DialogTrigger>
          <DialogContent className="max-h-[95dvh] overflow-auto p-2 sm:max-w-[95vw]">
            <DialogTitle className="px-4 pt-2 text-center">{caption}</DialogTitle>
            <Preview key={selected} src={previewSrc} label={caption} className="mx-auto h-auto max-h-[80dvh] w-full object-contain" />
          </DialogContent>
        </Dialog>
        <p className="text-center text-sm font-semibold" aria-live="polite">{caption}</p>
        {!context?.unavailable && styles.length > 0 && (
          <label className="block text-sm">
            Style for your order
            <select className="mt-1 block w-full rounded-md border bg-background p-2"
              value={context?.selection ? styleImages[context.selection.styleNumber - 1] : ''}
              required
              onChange={event => {
                const src = event.target.value;
                context?.selectStyle(styleImages.indexOf(src));
                setPhoto(src);
              }}>
              <option disabled value="">Choose a style</option>
              {styleImages.map(src => <option key={src} value={src}>{label(src)}</option>)}
            </select>
            <span className="mt-1 block text-xs text-muted-foreground">
              Browsing photos won’t change your order.
            </span>
          </label>
        )}
      </div>
      {thumbnails('Preview styles', styleImages)}
      {thumbnails('Photos & specifications', details)}
    </div>
  );
}
