/** @jest-environment node */
import { withdrawAd } from '@/lib/actions/ad-withdrawal.actions';
import { createAdvertiserCampaign, reviewAdvertiserCampaign } from '@/lib/actions/advertiser-campaign.actions';

jest.mock('next/cache', () => ({ revalidatePath: jest.fn() }));
jest.mock('@/lib/utils', () => ({ formatError: String }));
jest.mock('@/auth', () => ({ auth: async () => ({ user: { id: 'owner', role: mockRole } }) }));
jest.mock('@/db/prisma', () => ({
  get prisma() {
    return mockDb;
  },
}));

const id = '3f309ee7-99da-43ba-86c9-2cb2bee53dd5';
let mockRole = 'useradvertiser';
const ad = {
  id,
  userId: 'owner',
  status: 'approved',
  tier: 'Bronze',
  productId: null as string | null,
  type: 'clickThrough',
  purchaseId: 'purchase',
  updatedAt: new Date(),
};
const update = jest.fn(async ({ where, data }) => {
  if (where.id !== id || (where.userId && where.userId !== ad.userId) || where.status !== ad.status)
    throw Error('No match');
  Object.assign(ad, data);
  return ad;
});
const mockDb = {
  $transaction: async (run: (db: unknown) => Promise<void>) => run(mockDb),
  advertiserCampaign: { update, findUnique: async () => ({ ...ad }) },
  sponsoredProduct: { update },
  advertiserSubscription: { findFirst: async () => ({ id: 'active' }) },
  diamondProductSubmission: { update },
  advertiserProductAddonSubmission: { update },
  product: { update: jest.fn() },
  advertiserProductAddonPurchase: { update: jest.fn() },
  notification: { create: jest.fn() },
};
beforeEach(() => {
  jest.clearAllMocks();
  Object.assign(ad, { userId: 'owner', status: 'approved', productId: null });
  mockRole = 'useradvertiser';
});

test('a withdrawn footer banner returns to pending until reviewed by admin', async () => {
  const banner = {
    tier: 'Bronze',
    placement: 'primary' as const,
    imageUrl: 'https://example.ufs.sh/new',
    width: 728,
    height: 90,
  };
  expect((await createAdvertiserCampaign(banner)).success).toBe(false);
  expect((await withdrawAd({ id, kind: 'banner' })).success).toBe(true);
  expect(ad.status).toBe('withdrawn');
  expect((await createAdvertiserCampaign(banner)).success).toBe(true);
  expect(ad).toMatchObject({ status: 'pending', reviewedAt: null, denialReason: null, imageUrl: banner.imageUrl });
  expect((await createAdvertiserCampaign(banner)).success).toBe(false);
  expect((await withdrawAd({ id, kind: 'banner' })).success).toBe(false);
  mockRole = 'admin';
  expect((await reviewAdvertiserCampaign({ campaignId: id, decision: 'approve' })).success).toBe(true);
  expect(ad.status).toBe('approved');
});
test('rejects a different owner and a non-advertiser', async () => {
  ad.userId = 'someone else';
  expect((await withdrawAd({ id, kind: 'sponsored' })).success).toBe(false);
  mockRole = 'user';
  expect((await withdrawAd({ id, kind: 'banner' })).success).toBe(false);
  expect(ad.status).toBe('approved');
});
test('a click-through slot is returned once', async () => {
  await withdrawAd({ id, kind: 'addon' });
  await withdrawAd({ id, kind: 'addon' });
  expect(mockDb.advertiserProductAddonPurchase.update).toHaveBeenCalledTimes(1);
});
test.each(['diamond', 'addon'] as const)('withdrawn %s listings stay linked and hidden', async (kind) => {
  ad.productId = 'linked';
  expect((await withdrawAd({ id, kind })).success).toBe(true);
  expect(mockDb.product.update).toHaveBeenCalledWith({
    where: { id: 'linked', diamondAdvertiserId: 'owner' },
    data: { adHidden: true },
  });
  expect(mockDb.advertiserProductAddonPurchase.update).not.toHaveBeenCalled();
});
