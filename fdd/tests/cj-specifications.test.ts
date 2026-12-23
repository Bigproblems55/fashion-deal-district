import { cjSpecifications, normalizeSizes } from "@/lib/cj-specifications";

test("groups real variant values, cleans duplicates and extracts footwear details", () => {
  expect(
    cjSpecifications({
      productKeyEn: "Color-Size",
      variants: [
        { variantKey: "Blue-41" },
        { variantKey: "Black-39." },
        { variantKey: "Blue-39" },
      ],
      materialNameEn: '["Leather"]',
      description:
        "<p>Sole material: Rubber<br>Heel shape: Flat heel</p>Size: one size",
      productUnit: "pair(s)",
      productWeight: "746.00-1058.00",
    }),
  ).toEqual({
    Material: "Leather",
    Colors: "Blue, Black",
    Sizes: "39, 41",
    "Sole material": "Rubber",
    "Heel shape": "Flat heel",
    "Sold as": "pair",
    "Product weight": "746–1058 g",
  });
  expect(normalizeSizes("18to19, 20or21, 18to19")).toBe("18–19, 20/21");
});

test("only publishes known attributes, excluding supplier details and absent measurements", () => {
  expect(
    cjSpecifications({
      description:
        "CJ ID: secret<br>Supplier: store<br>Style: CJ123456<br>Material: https://example.org<br>Pattern: stripes",
      packingWeight: 0,
      productKeyEn: "Color-Size",
      variants: [{ variantKey: "incomplete" }],
    }),
  ).toEqual({ Pattern: "stripes" });
});
