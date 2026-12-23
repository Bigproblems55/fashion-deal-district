type ProductData = {
  productKeyEn?: string;
  productKeyEnSet?: string[];
  materialNameEnSet?: string[];
  materialNameEn?: string;
  productWeight?: string | number;
  packingWeight?: string | number;
  productUnit?: string;
  variants?: { variantKey?: string }[];
  description?: string;
};

function clean(value: string) {
  return value
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function list(value?: string[] | string) {
  if (!value) return [];
  if (typeof value === "string" && value.startsWith("[")) {
    try {
      return list(JSON.parse(value));
    } catch {
      return [];
    }
  }
  return (Array.isArray(value) ? value : value.split("-"))
    .map(clean)
    .filter(Boolean);
}

// Only recognized attributes are public. Never copy raw supplier HTML or identifiers.
const attribute =
  /^(?:(?:shoe |outsole |sole |upper |lining |inside |inner |insole |fabric |main |surface |boot |sock |bottom |heel )?material|(?:main )?fabric (?:composition|name)|fabric|pattern(?: type)?|style(?: type)?|(?:wearing|closure|fastening) (?:style|type|method)|closure|(?:heel|upper|boot|platform|shaft) (?:shape|height|type)|toe (?:shape|style|type)|sole (?:craft|type)|(?:applicable|suitable) (?:scene|season|sports?|age|occasion)|season|occasion|fit(?: type)?|thickness|elastic(?:ity)?|stretch|(?:sleeve|skirt|dress|pants|clothing|sock) (?:length|type|style)|neckline|collar(?: type)?|waist type|function|features?|elements|popular elements|colour|color|size|shoe size|children's socks size)$/i;

export function normalizeSizes(raw: string) {
  const sizes = [
    ...new Set(
      raw
        .split(/,\s*/)
        .map((size) =>
          size
            .trim()
            .replace(/^(\d+)\.$/, "$1")
            .replace(/^(\d+)to(\d+)$/i, "$1–$2")
            .replace(/^(\d+)or(\d+)$/i, "$1/$2"),
        )
        .filter(Boolean),
    ),
  ];
  if (sizes.every((size) => /^\d+(?:\.\d+)?$/.test(size)))
    sizes.sort((a, b) => Number(a) - Number(b));
  return sizes.join(", ");
}

export function cjSpecifications(data: ProductData) {
  const specs: Record<string, string> = {};
  function add(label: string, raw?: string) {
    if (!raw) return;
    const value = clean(raw);
    if (
      !value ||
      value.length > 500 ||
      /[<>]|https?:|www\.|@|\bcj\w*\b|\b(?:sku|supplier|dropshipping)\b|[a-f\d]{8}-[a-f\d]{4}-|\d{12,}|^(?:null|none|n\/a|other|undefined)$/i.test(
        value,
      )
    )
      return;
    specs[label] = value;
  }
  add(
    "Material",
    list(
      data.materialNameEnSet?.length
        ? data.materialNameEnSet
        : data.materialNameEn,
    ).join(", "),
  );
  const keys = list(data.productKeyEn || data.productKeyEnSet);
  const rows = (data.variants ?? [])
    .map((v) => (v.variantKey ?? "").split("-").map(clean))
    .filter((parts) => parts.length === keys.length);
  keys.forEach((key, index) => {
    const label = /colou?r/i.test(key)
      ? "Colors"
      : /size/i.test(key)
        ? "Sizes"
        : /^style$/i.test(key)
          ? "Styles"
          : "";
    if (!label) return;
    const values = [...new Set(rows.map((row) => row[index]).filter(Boolean))];
    add(label, values.join(", "));
  });
  const lines = (data.description ?? "")
    .replace(/<\s*(?:br|\/?(?:p|div|li|tr|h[1-6]))\b[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .split(/[\r\n]+/);
  for (const line of lines) {
    const pair = clean(line).match(/^([^:：]{2,38})\s*[:：]\s*(.+)$/);
    if (!pair) continue;
    const key = pair[1].trim().toLowerCase();
    if (!attribute.test(key)) continue;
    const label = /^colou?r$/.test(key)
      ? "Colors"
      : /^(shoe )?size$/.test(key)
        ? "Sizes"
        : key[0].toUpperCase() + key.slice(1);
    if (!specs[label]) add(label, pair[2]);
  }
  for (const [label, raw] of [
    ["Product weight", data.productWeight],
    ["Package weight", data.packingWeight],
  ] as const) {
    if (/^\d+(?:\.\d+)?(?:-\d+(?:\.\d+)?)?$/.test(String(raw))) {
      const weights = String(raw).split("-").map(Number);
      if (weights.every((n) => n > 0)) add(label, weights.join("–") + " g");
    }
  }
  add("Sold as", data.productUnit?.replace("(s)", ""));
  if (specs.Sizes) specs.Sizes = normalizeSizes(specs.Sizes);
  return specs;
}
