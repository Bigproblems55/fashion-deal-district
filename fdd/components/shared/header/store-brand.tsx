'use client';

import Image from 'next/image';
import { usePathname } from 'next/navigation';

export default function StoreBrand() {
  const isHome = usePathname() === '/';

  return (
    <Image
      src="/images/soleshoefootwearlogo.webp"
      alt="Sole Shoe Footwear"
      width={isHome ? 112 : 80}
      height={isHome ? 112 : 80}
      className={isHome ? 'size-20 md:size-28' : 'size-16 md:size-20'}
      priority
    />
  );
}
