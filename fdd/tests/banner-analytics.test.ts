/** @jest-environment node */
import { NextRequest } from 'next/server';
import { POST } from '../app/api/analytics/route';
import { prisma } from '@/db/prisma';
jest.mock('@/auth', () => ({
  auth: async () => ({ user: { id: 'shopper' } }),
}));
jest.mock('@/db/prisma', () => ({
  prisma: {
    analyticsEvent: { create: jest.fn() },
    advertiserCampaign: { findUnique: jest.fn() },
  },
}));
const id = '079ea942-a65e-4874-bd95-adf1c1e4a890';
function record(type: string, cookie = '') {
  return POST(
    new NextRequest('https://store.example/api/analytics', {
      method: 'POST',
      headers: { cookie, 'x-real-ip': '192.0.2.1' },
      body: JSON.stringify({ type, target: id, path: '/product/example' }),
    }),
  );
}
test.each(['ad_click', 'ad_impression'])(
  '%s attributes the banner without visitor identifiers',
  async (type) => {
    (prisma.advertiserCampaign.findUnique as jest.Mock).mockResolvedValue({
      id,
      status: 'approved',
      targetUrl: 'https://example.com',
    });
    const response = await record(type);
    expect(response.status).toBe(204);
    expect(response.cookies.getAll()).toHaveLength(0);
    expect(prisma.analyticsEvent.create).toHaveBeenCalledWith({
      data: { type, target: id, path: '/campaign', sessionId: 'campaign' },
    });
  },
);
test('opt-out skips campaign measurement', async () => {
  await record('ad_impression', 'analyticsConsent=deny');
  expect(prisma.advertiserCampaign.findUnique).not.toHaveBeenCalled();
  expect(prisma.analyticsEvent.create).not.toHaveBeenCalled();
});
test('unapproved campaigns cannot receive clicks', async () => {
  (prisma.advertiserCampaign.findUnique as jest.Mock).mockResolvedValue({
    id,
    status: 'pending',
  });
  await record('ad_click');
  expect(prisma.analyticsEvent.create).not.toHaveBeenCalled();
});
