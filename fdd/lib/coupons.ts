import type { Coupon } from '@/lib/generated/prisma/client';

export const NEW_CUSTOMER_CODE = 'NEW_CUSTOMER';
export const VIP_CODE = 'VIP20';

export function normalizeCouponCode(code: string) {
  return code.trim().toUpperCase().replace(/\s+/g, '_');
}

export function calculateCouponDiscount(itemsPrice: number, percentOff: number) {
  return Math.round(itemsPrice * percentOff) / 100;
}

export function assertCouponIsUsable(
  coupon: Coupon | null,
  newCustomerCouponEligible: boolean,
  now = new Date(),
  hasVerifiedPurchase = true
) {
  if (!coupon) throw new Error('Coupon code not found');
  if (coupon.availableAt > now) throw new Error('This coupon is not available yet');
  if (coupon.expiresAt <= now) throw new Error('This coupon has expired');
  if (coupon.code === NEW_CUSTOMER_CODE && !newCustomerCouponEligible) {
    throw new Error('NEW_CUSTOMER is only available before your first verified purchase');
  }
  if (coupon.code === VIP_CODE && !hasVerifiedPurchase) {
    throw new Error('VIP20 is only available after a verified purchase');
  }
  return coupon;
}
