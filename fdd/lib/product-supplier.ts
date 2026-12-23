type SupplierProduct = {
  brand: string;
  specifications: unknown;
  wooProduct?: { shop: string } | null;
};

export function productSupplier(product: SupplierProduct): string {
  const specifications = product.specifications;
  if (specifications && typeof specifications === 'object' && !Array.isArray(specifications)) {
    const source = specifications as Record<string, unknown>;
    if ('eprolo' in source) return 'EPROLO';
    if ('hertwill' in source) return 'Hertwill';
    if (Object.keys(source).some((key) => /^cj[\s_-]*(?:product[\s_-]*)?id$/i.test(key.trim()))) {
      return 'CJdropshipping';
    }
  }
  if (product.wooProduct?.shop?.trim()) return product.wooProduct.shop.trim();
  if (/^cj\s*dropshipping$/i.test(product.brand.trim())) return 'CJdropshipping';
  return 'Unassigned';
}
