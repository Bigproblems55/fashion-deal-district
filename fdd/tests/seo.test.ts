import { productJson, productMetadata, siteOrigin } from '../lib/seo';
import { defaults, seoSchema } from '../lib/seo-settings';

jest.mock('../db/prisma', () => ({ prisma: {} }));

const watch = {
  name: 'Quartz watch',
  slug: 'quartz-watch',
  description: 'Silver watch',
  brand: 'CJ Dropshipping',
  images: ['/watch.jpg'],
  stock: 3,
  rating: '0',
  numReviews: 0,
  id: '1',
};

test('imported products get unique share and search metadata', () => {
  const meta = productMetadata(watch);
  expect((meta.title as { absolute: string }).absolute).toContain(watch.name);
  expect(meta.description).toBe(watch.description);
  expect(meta.alternates?.canonical).toBe(siteOrigin + '/product/quartz-watch');
  expect(meta.openGraph?.images).toEqual([siteOrigin + '/watch.jpg']);
});

test('manual titles override the generated title independently', () => {
  const meta = productMetadata({
    ...watch,
    seoTitle: 'Custom',
    seoDescription: '',
  });
  expect(meta.title).toEqual({ absolute: 'Custom' });
  expect(meta.description).toBe(watch.description);
});

test('sale data matches visible prices and escapes embedded tags', () => {
  const json = productJson(
    { ...watch, description: '</script>' },
    '220',
    '179',
  );
  expect(json).not.toContain('<');
  const data = JSON.parse(json);
  expect(data.offers.price).toBe('179');
  expect(data.offers.priceSpecification.price).toBe('220');
  expect(data.aggregateRating).toBeUndefined();
  expect(data.brand).toBeUndefined();
});

test('regular offers report inventory and actual reviews', () => {
  const data = JSON.parse(
    productJson(
      { ...watch, stock: 0, rating: '4.5', numReviews: 2 },
      '220',
      null,
    ),
  );
  expect(data.offers.availability).toBe('https://schema.org/OutOfStock');
  expect(data.offers.priceSpecification).toBeUndefined();
  expect(data.aggregateRating.reviewCount).toBe(2);
});

test('verification accepts tokens and rejects markup and invalid image URLs', () => {
  expect(seoSchema.safeParse({ ...defaults, google: 'test_1-2' }).success).toBe(
    true,
  );
  expect(seoSchema.safeParse({ ...defaults, bing: '<meta>' }).success).toBe(
    false,
  );
  expect(
    seoSchema.safeParse({ ...defaults, image: 'javascript:void(0)' }).success,
  ).toBe(false);
});
