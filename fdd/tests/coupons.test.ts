import { assertCouponIsUsable, calculateCouponDiscount, normalizeCouponCode, VIP_CODE } from '@/lib/coupons';
import type { Coupon } from '@/lib/generated/prisma/client';

const now = new Date('2026-12-04T12:00:00.000Z');
const coupon: Coupon = {
  id: '00000000-0000-4000-8000-000000000015',
  code: 'NEW_CUSTOMER',
  percentOff: 15,
  availableAt: new Date('2026-01-01T00:00:00.000Z'),
  expiresAt: new Date('2027-01-01T00:00:00.000Z'),
  createdAt: now,
  updatedAt: now,
};

describe('coupons', () => {
  test('normalizes customer-entered codes', () => {
    expect(normalizeCouponCode(' new customer ')).toBe('NEW_CUSTOMER');
  });

  test('rounds a percentage discount to cents', () => {
    expect(calculateCouponDiscount(19.99, 15)).toBe(3);
  });

  test('rejects NEW_CUSTOMER after a verified purchase', () => {
    expect(() => assertCouponIsUsable(coupon, false, now)).toThrow('only available before your first verified purchase');
  });

  test('allows VIP20 only after a verified purchase', () => {
    const vipCoupon = { ...coupon, code: VIP_CODE, percentOff: 20 };
    expect(() => assertCouponIsUsable(vipCoupon, false, now, false)).toThrow('only available after a verified purchase');
    expect(assertCouponIsUsable(vipCoupon, false, now, true).code).toBe(VIP_CODE);
  });

  test('rejects codes outside their availability window', () => {
    expect(() => assertCouponIsUsable({ ...coupon, code: 'FUTURE', availableAt: new Date('2026-12-05') }, true, now)).toThrow('not available yet');
    expect(() => assertCouponIsUsable({ ...coupon, code: 'OLD', expiresAt: new Date('2026-12-01') }, true, now)).toThrow('expired');
  });
});
