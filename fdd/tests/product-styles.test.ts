import { productStyles, variationLabel } from "@/lib/product-styles";

test("groups supplier options by photo, maps the main photo to R2 and skips charts", () => {
  const styles = productStyles("r2", ["chart", "blue"], {
    bigImage: "primary",
    productKeyEn: "Color-Size",
    variants: [
      { variantImage: "blue", variantKey: "Blue-41" },
      { variantImage: "primary", variantKey: "Red-39" },
      { variantImage: "blue", variantKey: "Blue-38" },
    ],
  });
  expect(styles).toEqual([
    { image: "r2", name: "Red", options: ["Color: Red · Size: 39"] },
    {
      image: "blue",
      name: "Blue",
      options: ["Color: Blue · Size: 38", "Color: Blue · Size: 41"],
    },
  ]);
  expect(
    variationLabel({ styleNumber: 2, variation: styles[1].options[0] }),
  ).toBe("Style 2 · Color: Blue · Size: 38");
  expect(variationLabel({ styleNumber: 1, color: "Tan" })).toBe(
    "Style 1 · Color: Tan",
  );
});

test("shared photos keep every variation without guessing a color", () => {
  const styles = productStyles("main", [], {
    productKeyEn: "Color",
    variants: [{ variantKey: "Red" }, { variantKey: "Pink" }],
  });
  expect(styles).toEqual([
    { image: "main", name: "", options: ["Color: Pink", "Color: Red"] },
  ]);
});
