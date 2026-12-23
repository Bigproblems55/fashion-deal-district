import { searchTerm } from '@/lib/search-analytics';
import {
  analyticsAllowed,
  analyticsCookie,
  preferenceCookie,
} from '@/lib/analytics-consent';
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/db/prisma';

const allowedTypes = new Set([
  'page_view',
  'click',
  'ad_click',
  'ad_impression',
]);
const clean = (value: unknown, max: number) =>
  typeof value === 'string' ? value.trim().slice(0, max) || null : null;

export async function POST(request: NextRequest) {
  if (
    !analyticsAllowed(
      request.cookies.get(preferenceCookie)?.value,
      request.headers,
    )
  ) {
    const response = new NextResponse(null, { status: 204 });
    response.headers.set('x-page-view', 'privacy');
    if (request.cookies.has(analyticsCookie))
      response.cookies.delete(analyticsCookie);
    return response;
  }
  try {
    const body = await request.json();
    const type = clean(body.type, 30);
    const path = clean(body.path, 1000);
    if (!type || !allowedTypes.has(type) || !path || !path.startsWith('/')) {
      return NextResponse.json(
        { error: 'Invalid analytics event' },
        { status: 400 },
      );
    }

    const session = await auth();
    if (session?.user?.role === 'admin') {
      return new NextResponse(null, {
        status: 204,
        headers: { 'x-page-view': 'admin' },
      });
    }
    if (type === 'ad_click' || type === 'ad_impression') {
      const id = body.target;
      if (
        typeof id !== 'string' ||
        !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)
      ) {
        return new NextResponse(null, { status: 400 });
      }
      const campaign = await prisma.advertiserCampaign.findUnique({
        where: { id },
        select: { id: true, status: true, targetUrl: true },
      });
      if (
        campaign?.status !== 'approved' ||
        (type === 'ad_click' && !campaign.targetUrl)
      ) {
        return new NextResponse(null, { status: 204 });
      }
      // Campaign totals need no visitor, account, IP or browsing history.
      await prisma.analyticsEvent.create({
        data: {
          type,
          target: campaign.id,
          path: '/campaign',
          sessionId: 'campaign',
        },
      });
      const response = new NextResponse(null, { status: 204 });
      if (type === 'ad_click') response.headers.set('x-click', 'recorded');
      return response;
    }
    const existingSessionId = request.cookies.get(analyticsCookie)?.value;
    const sessionId = existingSessionId || crypto.randomUUID();
    const forwardedFor = request.headers
      .get('x-forwarded-for')
      ?.split(',')[0]
      ?.trim();
    const ipAddress = clean(
      forwardedFor || request.headers.get('x-real-ip'),
      64,
    );
    const searchQuery =
      type === 'page_view' ? searchTerm(path, body.searchQuery) : null;
    const base = {
      path,
      pageTitle: clean(body.pageTitle, 300),
      referrer: clean(body.referrer, 1000),
      target: clean(body.target, 300),
      ipAddress,
      sessionId,
      userId: session?.user?.id || null,
    };

    await prisma.$transaction([
      prisma.analyticsEvent.create({ data: { ...base, type, searchQuery } }),
      ...(type === 'page_view' && searchQuery
        ? [
            prisma.analyticsEvent.create({
              data: { ...base, type: 'search', searchQuery },
            }),
          ]
        : []),
    ]);

    const response = new NextResponse(null, { status: 204 });
    response.headers.set(
      type === 'click' ? 'x-click' : 'x-page-view',
      'recorded',
    );
    if (!existingSessionId)
      response.cookies.set(analyticsCookie, sessionId, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24,
      });
    return response;
  } catch {
    return NextResponse.json(
      { error: 'Unable to record analytics' },
      { status: 500 },
    );
  }
}
