export function storeCategory(product, fallback = 'Shoes') {
  const supplierCategory = String(product.category?.name ?? '');
  const searchable = `${supplierCategory} ${product.name ?? ''}`;
  if (/\bboots?\b/i.test(searchable)) return 'Boots';
  if (/sneaker|trainer|running shoe/i.test(searchable)) return 'Sneakers';
  return fallback;
}
