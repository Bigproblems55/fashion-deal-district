/** @jest-environment node */
import { getStripeServer } from '../lib/stripe-server';

test.each(['', '   ', 'whsec_fixture', 'pk_test_fixture'])(
  'rejects missing or misplaced server credentials without exposing them',
  (value) => {
    const env = jest.replaceProperty(process, 'env', { ...process.env, STRIPE_SECRET_KEY: value });
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(getStripeServer).toThrow('Stripe payments are temporarily unavailable');
      expect(log).toHaveBeenCalledWith('STRIPE_SECRET_KEY is missing or invalid in this deployment.');
    } finally {
      env.restore();
      log.mockRestore();
    }
  },
);
