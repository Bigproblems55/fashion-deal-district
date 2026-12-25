import Image from 'next/image';

export default function StoreBrand() {
  return (
    <Image
      src="/images/transparentLogo.webp"
      alt="Fashion Deal District"
      width={2122}
      height={308}
      className="h-auto w-full"
      priority
    />
  );
}
