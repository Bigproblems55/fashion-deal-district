import { randomBytes } from 'node:crypto';

export const REFERRAL_CREDIT_DOLLARS = 5;
export const REFERRAL_REWARD_POINTS = 5;

export function normalizeReferralCode(code: string) {
  return code.trim().toUpperCase();
}

export function createReferralCode() {
  return randomBytes(6).toString('hex').toUpperCase();
}

export function calculateAccountCreditDiscount(credit: number, orderTotal: number) {
  return Math.round(Math.min(Math.max(0, credit), Math.max(0, orderTotal)) * 100) / 100;
}
