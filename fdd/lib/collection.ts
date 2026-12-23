export type Collection = 'Men' | 'Women' | 'Kids';

export function isCollection(gender?: string): gender is Collection {
  return gender === 'Men' || gender === 'Women' || gender === 'Kids';
}

export type FootwearCategory = 'Sneakers' | 'Boots' | 'Dress Shoes';

export function footwearCategory(value?: string): FootwearCategory | undefined {
  const normalized = value?.trim().toLowerCase();
  return (['Sneakers', 'Boots', 'Dress Shoes'] as const).find(
    (category) => category.toLowerCase() === normalized,
  );
}

export function isFootwearCategory(category?: string): category is FootwearCategory {
  return Boolean(footwearCategory(category));
}
