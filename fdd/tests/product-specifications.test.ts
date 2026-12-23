import { splitSpecifications, supplierImages } from '@/lib/product-specifications';

test('separates private CJ identifiers and keeps public text', () => {
  for (const key of ['CJ ID', 'cjId', 'CJ Product ID', 'cj_id']) {
    expect(splitSpecifications({ [key]: 'private', Material: 'Linen' })).toEqual({
      cjId: 'private', specifications: { Material: 'Linen' }, specImages: [],
    });
  }
});

test('collects distinct specification images without removing text size charts', () => {
  const chart = 'https://image.watchmesparkleandshine.com/sku/chart.webp';
  const result = splitSpecifications({
    'Spec images': [chart, '/images/detail.png', chart],
    'Size chart': 'Small, medium, large',
    Diagram: 'https://cf.cjdropshipping.com/photo.jpg',
  });
  expect(result.specImages).toEqual([chart, '/images/detail.png', 'https://cf.cjdropshipping.com/photo.jpg']);
  expect(result.specifications).toEqual({ 'Size chart': 'Small, medium, large' });
});

test('supplier gallery excludes the main image, duplicates and untrusted sources', () => {
  const base = 'https://cf.cjdropshipping.com/';
  expect(supplierImages({
    bigImage: base + 'main.jpg',
    productImageSet: [base + 'main.jpg', base + 'side.jpg'],
    description: `<img src="${base}chart.png"><img src="https://example.org/unknown.jpg">`,
    variants: [{ variantImage: base + 'side.jpg' }],
  })).toEqual([base + 'side.jpg', base + 'chart.png']);
});

test('keeps CJ variant photos on the Alibaba image host without allowing unrelated paths', () => {
  const src = 'https://cbu01.alicdn.com/img/ibank/blue!!1-cib.jpg';
  expect(supplierImages({ variants: [
    {variantImage:src},
    {variantImage:'https://cbu01.alicdn.com/other/image.jpg'},
    {variantImage:'https://cbu01.alicdn.com.example.org/img/ibank/image.jpg'},
  ] })).toEqual([src]);
});
