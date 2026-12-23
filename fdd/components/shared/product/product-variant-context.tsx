"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { variantKey } from "@/lib/shipping-rates";
import type { CartItem } from "@/types";
import type { Style } from "@/lib/product-styles";

type VariantContextValue = {
  shipping?: CartItem["shipping"];
  setShipping: (value: CartItem["shipping"], key?: string) => void;
  shippingFor: (key: string) => CartItem["shipping"];
  styles: Style[];
  selection?: { styleNumber: number; image: string; variation?: string };
  selectStyle: (index: number) => void;
  chooseOption: (option: string) => void;
  unavailable: boolean;
};

const ProductVariantContext = createContext<VariantContextValue | null>(null);

export function ProductVariantProvider({
  styles,
  mainImage,
  unavailable,
  preselect = false,
  children,
}: {
  styles: Style[];
  unavailable: boolean;
  preselect?: boolean;
  mainImage: string;
  children: ReactNode;
}) {
  // The displayed photo is independent of the shopper's confirmed order.
  const [index, setIndex] = useState(preselect ? 0 : -1);
  const [choice, setChoice] = useState(preselect ? styles[0]?.options[0] ?? "" : "");
  const [rates, setRates] = useState<Record<string, CartItem["shipping"]>>({});
  const style = styles[index];
  const variation =
    style?.options.length === 1 ? style.options[0] : choice || undefined;
  return (
    <ProductVariantContext.Provider
      value={{
        shipping: rates[variantKey(variation) ?? ""],
        shippingFor: (key) => rates[key],
        setShipping(value, key = variantKey(variation) ?? "") {
          setRates((previous) => ({ ...previous, [key]: value }));
        },
        styles,
        unavailable,
        selection: style && {
          styleNumber: index + 1,
          image: style.photoUnavailable ? mainImage : style.image,
          variation,
        },
        selectStyle(next) {
          if (next !== index) {
            setChoice("");
          }
          setIndex(next);
        },
        chooseOption(value) {
          setChoice(value);
        },
      }}
    >
      {children}
    </ProductVariantContext.Provider>
  );
}

export function useProductVariant() {
  return useContext(ProductVariantContext);
}
