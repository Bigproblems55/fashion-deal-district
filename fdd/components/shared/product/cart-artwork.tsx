import Image from 'next/image';

export default function CartArtwork() {
  return (
    <Image
      src="/images/addtocart.webp"
      alt="Add to Cart"
      width={1174}
      height={248}
      sizes="(max-width: 640px) 65vw, 240px"
      className="mx-auto h-auto w-full max-w-60 transition hover:brightness-110"
    />
  );
}
