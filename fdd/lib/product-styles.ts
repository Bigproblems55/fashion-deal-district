export type Style = {
  image: string;
  photoUnavailable?: boolean;
  name: string;
  options: string[];
};

type Variant = { variantImage?: string | null; variantKey?: string | null };

export function productStyles(
  main: string,
  gallery: string[],
  data: {
    bigImage?: string | null;
    productKeyEn?: string | null;
    variants?: Variant[] | null;
  },
): Style[] {
  const keys = data.productKeyEn?.split("-").map((key) => key.trim()) ?? [];
  const grouped = new Map<string, Set<string>>();
  for (const variant of data.variants ?? []) {
    const src = variant.variantImage;
    const image =
      src && src !== data.bigImage && gallery.includes(src) ? src : main;
    const value = variant.variantKey?.trim();
    if (!value) continue;
    const options = grouped.get(image) ?? new Set<string>();
    options.add(value);
    grouped.set(image, options);
  }
  return [...new Set([main, ...gallery])].flatMap((image) => {
    const group = grouped.get(image);
    if (!group) return [];
    const values = [...group].sort((a, b) =>
      a.localeCompare(b, "en", { numeric: true }),
    );
    const rows = values.map((value) => value.split("-"));
    const aligned =
      keys.length > 0 && rows.every((row) => row.length === keys.length);
    const name = aligned
      ? keys
          .flatMap((key, i) =>
            !/size/i.test(key) && rows.every((row) => row[i] === rows[0][i])
              ? [rows[0][i]]
              : [],
          )
          .join(" · ")
      : "";
    const options = values.map((value, index) =>
      aligned
        ? keys.map((key, i) => key + ": " + rows[index][i]).join(" · ")
        : value,
    );
    return [{ image, name, options }];
  });
}

export function variationLabel(item: {
  styleNumber?: number | null;
  color?: string | null;
  variation?: string | null;
}) {
  return [
    item.styleNumber && "Style " + item.styleNumber,
    item.variation || (item.color && "Color: " + item.color),
  ]
    .filter(Boolean)
    .join(" · ");
}
