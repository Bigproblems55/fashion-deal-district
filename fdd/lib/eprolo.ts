// The importer stores this source record independently of the editable brand.
export function isEproloProduct(specifications: unknown): boolean {
  return !!specifications && typeof specifications === 'object' && 'eprolo' in specifications;
}
