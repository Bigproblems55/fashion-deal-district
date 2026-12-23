import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Star } from 'lucide-react';
import { prisma } from '@/db/prisma';
import { formatDateTime } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default async function AdvertiserProductReviewHistoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = await prisma.product.findUnique({
    where: { id },
    select: {
      name: true,
      slug: true,
      rating: true,
      Review: {
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { id: true, name: true, username: true } } },
      },
    },
  });
  if (!product) notFound();

  return <div className="space-y-6">
    <Button variant="outline" nativeButton={false} render={<Link href="/advertiser" />}><ArrowLeft /> Back to dashboard</Button>
    <div><h1 className="text-3xl font-bold">Reviews for {product.name}</h1><p className="mt-2 text-muted-foreground">{product.Review.length} {product.Review.length === 1 ? 'review' : 'reviews'} · {Number(product.rating).toFixed(1)} average rating · <Link className="text-primary hover:underline" href={`/product/${product.slug}`}>View product</Link></p></div>
    {product.Review.length ? <div className="space-y-4">{product.Review.map((review) => <Card key={review.id}>
      <CardHeader><div className="flex flex-wrap items-start justify-between gap-3"><div><CardTitle>{review.title}</CardTitle>{review.user ? <Link className="mt-1 inline-block text-sm text-primary hover:underline" href={`/advertiser/reviews/users/${review.user.id}`}>{review.user.username || review.user.name}</Link> : <p className="mt-1 text-sm text-muted-foreground">Deleted user</p>}</div><span className="flex items-center gap-1 font-semibold"><Star className="size-4 fill-yellow-400 text-yellow-500" />{review.rating}/5</span></div></CardHeader>
      <CardContent><p className="whitespace-pre-wrap">{review.description}</p><p className="mt-4 text-xs text-muted-foreground">{formatDateTime(review.createdAt).dateTime}</p></CardContent>
    </Card>)}</div> : <p className="text-muted-foreground">This product does not have any reviews.</p>}
  </div>;
}
