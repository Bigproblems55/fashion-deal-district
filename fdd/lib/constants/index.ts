import { BITCOIN_TESTNET_METHOD, isBitcoinTestnetMethod } from '../bitcoin-testnet-method';

export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME ||  'Sole Shoe Footwear'
export const APP_DESCRIPTION = process.env.NEXT_PUBLIC_APP_DESCRIPTION || "Shop footwear at Sole Shoe Footwear.";
export const SERVER_URL = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000';
export const LATEST_PRODUCTS_LIMIT = Math.max(32, Number(process.env.LATEST_PRODUCTS_LIMIT) || 32);
export const signInDefaultValues  = {
    email:'',
    password:''
};
export const signUpDefaultValues  = {
    name: '',
    email:'',
    password:'',
    confirmPassword: ''
};
// make sure this is empty strings for production deploy
export const shippingAddressDefaultValues = {
    fullName: '',
    streetAddress: '',
    city: '',
    state: '',
    postalCode: '',
    country: ''
}
const configuredPaymentMethods = process.env.PAYMENT_METHODS
    ? process.env.PAYMENT_METHODS.split(',').map((method) => method.trim()).filter(Boolean)
    : ['Paypal', 'Stripe'];
export const BITCOIN_TESTNET_ENABLED = process.env.BITCOIN_TESTNET_ENABLED === 'true' &&
    Boolean(process.env.BITCOIN_TESTNET_RPC_URL && process.env.BITCOIN_TESTNET_RPC_USER &&
        process.env.BITCOIN_TESTNET_RPC_PASSWORD && process.env.BITCOIN_TESTNET_WALLET);
export const PAYMENT_METHODS = [
    ...configuredPaymentMethods.filter((method) => !isBitcoinTestnetMethod(method)),
    ...(BITCOIN_TESTNET_ENABLED ? [BITCOIN_TESTNET_METHOD] : []),
];
export const DEFAULT_PAYMENT_METHOD = process.env.DEFAULT_PAYMENT_METHOD || 'Paypal'

export const PAGE_SIZE = Number(process.env.PAGE_SIZE) || 6;
export const PRODUCT_PAGE_SIZE = 18;
export const USER_ROLES = ['user', 'admin'] as const;

export const productDefaultValues = {
  name: '',
  slug: '',
  category: '',
  images: [],
  brand: '',
  color: 'Unspecified',
  style: 'Unspecified',
  gender: 'Unisex',
  description: '',
  price: '0',
  stock: 0,
  rating: '0',
  numReviews: '0',
  isFeatured: false,
  banner: null,
  pageFeaturedBanner: null,
  bannerWidth: 1920,
  bannerHeight: 680,
  pageFeaturedBannerWidth: 1920,
  pageFeaturedBannerHeight: 680,
};
export const reviewFormDefaultValues = {
    comment: '',
    rating: 0,
    title: '',
};

export const SENDER_EMAIL = process.env.SENDER_EMAIL || 'onboarding@resend.dev';
