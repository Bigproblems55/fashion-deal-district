import Stripe from 'stripe';

export function getStripeServer() {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key || !/^(sk|rk)_(test|live)_\S+$/.test(key)) {
    console.error('STRIPE_SECRET_KEY is missing or invalid in this deployment.');
    throw new Error('Stripe payments are temporarily unavailable. Please try again later.');
  }
  return new Stripe(key);
}
