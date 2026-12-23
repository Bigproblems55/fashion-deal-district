"use client";

import { useRouter } from "next/navigation";
import { useProductVariant } from "@/components/shared/product/product-variant-context";
import { changeShipping } from "@/lib/actions/cart.actions";
import { displayShippingMethod, variantKey } from "@/lib/shipping-rates";
import type { Cart } from "@/types";
import { useState, useTransition } from "react";
import { ChevronDown, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { shippingCountries } from "@/lib/shipping-countries";
import {
  getShippingOptions,
  getShippingRates,
  getDestinations,
} from "@/lib/actions/shipping.actions";
import type { ShippingVariant } from "@/lib/cj-shipping";

type Rates = Awaited<ReturnType<typeof getShippingRates>>;
const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export default function ShippingWidget({
  cart,
  productId,
  connected,
}: {
  cart?: Cart;
  productId: string;
  connected: boolean;
}) {
  const context = useProductVariant();
  const router = useRouter();
  const selection = context?.selection;
  const productLines =
    cart?.items.filter((item) => item.productId === productId) ?? [];
  const preferred = selection?.variation ?? productLines[0]?.variation;
  const [variants, setVariants] = useState<ShippingVariant[]>();
  const [spec, setSpec] = useState<{ id: string; preferred?: string }>();
  const variantId =
    spec && spec.preferred === preferred
      ? spec.id
      : (
          variants?.find(
            (v) => v.label === variantKey(preferred) || v.label === preferred,
          ) ??
          variants?.find((v) => v.warehouses.length) ??
          variants?.[0]
        )?.id;
  const [warehouse, setWarehouse] = useState("");
  const [country, setCountry] = useState("US");
  const [quoteResult, setRates] = useState<{ key: string; data: Rates } | null>(
    null,
  );
  const [coverage, setCoverage] = useState<{
    method: string;
    names: string[];
  }>();
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const variant = variants?.find((item) => item.id === variantId);
  const origin =
    variant?.warehouses.find((item) => item.code === warehouse) ??
    variant?.warehouses[0];

  const line =
    variant &&
    productLines.find(
      (item) =>
        item.variation === variant.label ||
        variantKey(item.variation) === variant.label ||
        variants?.length === 1,
    );
  const qty = line?.qty ?? 1;
  const key = JSON.stringify([variantId, origin?.code, country, qty]);
  const rates = quoteResult?.key === key ? quoteResult.data : null;
  const choiceKey =
    variant &&
    variants?.length === 1 &&
    !context?.styles.some((style) => style.options.length)
      ? ""
      : (variant?.label ?? "");
  const chosen = line?.shipping ?? context?.shippingFor(choiceKey);

  function choose(rate: NonNullable<Rates>[number]) {
    if (!origin || !context || pending) return;
    const shipping = {
      method: rate.logisticName,
      days: rate.logisticAging ?? "",
      origin: origin.code,
      country,
      cents: Math.round(rate.logisticPrice * 100),
      manual: true,
    };
    setError("");
    if (!line) return context.setShipping(shipping, choiceKey);
    run(async () => {
      const result = await changeShipping({ ...line, shipping });
      if (!result.success) return setError(result.message);
      router.refresh();
    });
  }

  function run(action: () => Promise<void>) {
    setError("");
    startTransition(async () => {
      try {
        await action();
      } catch {
        setError("The shipping provider could not complete this request. Please try again.");
      }
    });
  }

  function reset() {
    setError("");
    setRates(null);
    setCoverage(undefined);
  }

  function load() {
    run(async () => {
      const data = await getShippingOptions(productId);
      if (!data) throw new Error();
      setVariants(data);
    });
  }

  function quote() {
    if (!variant || !origin) return;
    reset();
    run(async () => {
      const data = await getShippingRates(
        productId,
        variant.id,
        origin.code,
        country,
        qty,
      );
      if (!data) throw new Error();
      setRates({ key, data });
    });
  }

  function showCountries(method: string) {
    if (!variant || !origin) return;
    if (coverage?.method === method) return setCoverage(undefined);
    run(async () => {
      const names = await getDestinations(
        productId,
        variant.id,
        origin.code,
        method,
      );
      if (!names) throw new Error();
      setCoverage({ method, names });
    });
  }

  return (
    <Card className="mt-8 rounded-xl border p-5">
      <details
        className="group"
        onToggle={(event) => {
          if (event.currentTarget.open && connected && !variants && !pending)
            load();
        }}
      >
        <summary className="flex cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
          <Truck className="size-5" aria-hidden />
          <span className="text-lg font-semibold">Shipping estimator</span>
          <span className="rounded-full bg-muted px-2 py-1 text-xs">
            Admin only
          </span>
          <ChevronDown
            className="ml-auto size-4 group-open:rotate-180"
            aria-hidden
          />
        </summary>
        <p className="mt-3 text-muted-foreground">
          {connected
            ? "Click a shipping rate to use it for the displayed specification. Availability depends on the destination and product variant."
            : "No shipping service is linked to this product."}
        </p>
        {variants && !variants.length && <p>No product variants available.</p>}
        {variant && (
          <fieldset
            disabled={pending}
            className="mt-5 grid min-w-0 gap-4 md:grid-cols-3 [&_select]:mt-2 [&_select]:block [&_select]:h-10 [&_select]:w-full [&_select]:rounded-md [&_select]:border [&_select]:bg-background [&_select]:px-2"
          >
            <label className="min-w-0 font-medium">
              Product specification
              <select
                value={variantId}
                onChange={(event) => {
                  reset();
                  setSpec({ id: event.target.value, preferred });
                  setWarehouse("");
                }}
              >
                {variants?.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                    {!v.warehouses.length ? " (out of stock)" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="min-w-0 font-medium">
              Ship from
              <select
                disabled={!origin}
                value={origin?.code ?? ""}
                onChange={(event) => {
                  reset();
                  setWarehouse(event.target.value);
                }}
              >
                {!origin && <option value="">No stock available</option>}
                {variant.warehouses.map((w) => (
                  <option key={w.code} value={w.code}>
                    {w.name} ({w.code})
                  </option>
                ))}
              </select>
            </label>
            <label className="min-w-0 font-medium">
              Ship to
              <select
                value={country}
                onChange={(event) => {
                  reset();
                  setCountry(event.target.value);
                }}
              >
                {shippingCountries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex flex-wrap items-center justify-between gap-3 md:col-span-3">
              <p className="wrap-anywhere text-muted-foreground">
                {variant.sku} · Qty {qty}
                {variant.grams ? " · " + variant.grams + " g" : ""}
                {origin &&
                  " · " + origin.stock.toLocaleString("en-US") + " in stock"}
              </p>
              <Button
                type="button"
                disabled={!origin || pending}
                onClick={quote}
              >
                Check rates
              </Button>
            </div>
          </fieldset>
        )}
        <div role="status">
          {pending && <p className="mt-4">Checking shipping rates…</p>}
          {error && (
            <p className="mt-4 text-destructive">
              {error}{" "}
              {!variants && (
                <button onClick={load} className="underline">
                  Retry
                </button>
              )}
            </p>
          )}
          {rates?.length === 0 && (
            <p className="mt-4">
              No shipping services returned for this route. Try a different
              country or warehouse.
            </p>
          )}
        </div>
        {!!rates?.length && (
          <div className="mt-5 max-h-96 overflow-auto rounded-lg border">
            <p role="status" className="p-3 font-medium">
              {chosen
                ? (line
                    ? "Saved in cart"
                    : "Selected for " +
                      variant?.label +
                      " · Add this variation to your cart") +
                  " — " +
                  displayShippingMethod(chosen.method) +
                  " " +
                  usd.format(chosen.cents / 100)
                : "Select a rate for " + variant?.label + " × " + qty}
            </p>
            {rates.map((rate, index) => {
              const active =
                chosen?.method === rate.logisticName &&
                chosen.origin === origin?.code &&
                chosen.country === country;
              const days =
                rate.logisticAging?.replace(
                  /^(\d+(?:\s*-\s*\d+)?)$/,
                  "$1 days",
                ) ?? "Transit time unavailable";
              return (
                <div className="border-t" key={index}>
                  <button
                    type="button"
                    disabled={pending}
                    aria-pressed={active}
                    onClick={() => choose(rate)}
                    className="grid w-full cursor-pointer grid-cols-[1fr_auto] items-center gap-2 p-3 text-left hover:bg-muted aria-pressed:bg-muted sm:grid-cols-[1fr_1fr_auto]"
                  >
                    <span className="font-medium">
                      {active ? "✓ " : "○ "}
                      {displayShippingMethod(rate.logisticName)}
                    </span>
                    <span className="text-sm">{days}</span>
                    <span className="text-right font-semibold tabular-nums">
                      {usd.format(rate.logisticPrice)}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="mx-3 mb-2 text-xs underline"
                    disabled={pending}
                    aria-expanded={coverage?.method === rate.logisticName}
                    onClick={() => showCountries(rate.logisticName)}
                  >
                    Countries served
                  </button>
                  {coverage?.method === rate.logisticName && (
                    <p className="p-3 text-xs">
                      {coverage.names.join(", ") || "No destinations reported."}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </details>
    </Card>
  );
}
