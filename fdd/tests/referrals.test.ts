import {
  calculateAccountCreditDiscount,
  createReferralCode,
  normalizeReferralCode,
  REFERRAL_CREDIT_DOLLARS,
  REFERRAL_REWARD_POINTS,
} from '@/lib/referrals';

describe('referral program', () => {
  test('defines five dollars and five points for each referral reward', () => {
    expect(REFERRAL_CREDIT_DOLLARS).toBe(5);
    expect(REFERRAL_REWARD_POINTS).toBe(5);
  });

  test('normalizes referral codes', () => {
    expect(normalizeReferralCode(' ab12cd ')).toBe('AB12CD');
  });

  test('creates shareable 12-character codes', () => {
    expect(createReferralCode()).toMatch(/^[A-F0-9]{12}$/);
  });

  test('does not apply more credit than the remaining order total', () => {
    expect(calculateAccountCreditDiscount(5, 3.25)).toBe(3.25);
    expect(calculateAccountCreditDiscount(5, 25)).toBe(5);
  });
});
