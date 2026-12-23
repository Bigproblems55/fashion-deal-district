import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/db/prisma';

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get('q')?.trim().slice(0, 80) || '';
  if (query.length < 2) return NextResponse.json([]);
  const products = await prisma.product.findMany({
    where: { adHidden: false, OR: [
      { name: { contains: query, mode: 'insensitive' } }, { brand: { contains: query, mode: 'insensitive' } },
      { category: { contains: query, mode: 'insensitive' } }, { color: { contains: query, mode: 'insensitive' } },
      { style: { contains: query, mode: 'insensitive' } }, { gender: { contains: query, mode: 'insensitive' } },
    ] },
    select: { name: true, brand: true, category: true, color: true, style: true, gender: true },
    orderBy: { rating: 'desc' }, take: 8,
  });
  const seen = new Set<string>();
  const suggestions: { label: string; type: string }[] = [];
  for (const product of products) for (const [type, label] of Object.entries(product)) {
    if (label.toLowerCase().includes(query.toLowerCase()) && !seen.has(label.toLowerCase())) {
      seen.add(label.toLowerCase()); suggestions.push({ label, type });
    }
  }
  return NextResponse.json(suggestions.slice(0, 8));
}
