import { getStorefrontPrices } from '../lib/catalog-pricing';

jest.mock('../db/prisma', () => ({ prisma: {} }));

const product = { price: '220', brandPrice: '179', salePrice: '179' };

test.each([true, false])('sale keeps the admin markdown with brand pricing %s', (useBrandPrice) => {
  expect(getStorefrontPrices(product, useBrandPrice)).toEqual({
    price: '220', salePrice: '179', unitPrice: '179',
  });
});

test('removing the sale restores brand pricing', () => {
  expect(getStorefrontPrices({ ...product, salePrice: null }, true)).toEqual({
    price: '179', salePrice: null, unitPrice: '179',
  });
});

test.each([
  [false, '249.99', '220'],
  [true, '249.99', '249.99'],
  [true, '179.99', '179.99'],
  [true, null, '220'],
] as const)('source selection with useBrandPrice=%s and Brand Price=%s', (useBrandPrice, brandPrice, expected) => {
  expect(getStorefrontPrices({ price: '220', brandPrice }, useBrandPrice)).toEqual({
    price: expected, salePrice: null, unitPrice: expected,
  });
});
