"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { customerRates } from "@/lib/actions/shipping.actions";
import { changeShipping } from "@/lib/actions/cart.actions";
import { rateKey, rateLabel, type ShippingRate } from "@/lib/shipping-rates";
import { shippingCountries } from "@/lib/shipping-countries";
import type { CartItem } from "@/types";

type Choice = NonNullable<CartItem["shipping"]>;
type Props = { item: CartItem } & (
  | { saved: true; onChoose?: never }
  | { saved?: false; onChoose: (rate: Choice | undefined) => void }
);

export default function ShippingPicker({ item, saved, onChoose }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [country, setCountry] = useState(item.shipping?.country ?? "US");
  const [rates, setRates] = useState<ShippingRate[]>();
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const choice = item.shipping;
  function load(destination: string) {
    setCountry(destination);
    setOpen(true);
    setRates(undefined);
    setError("");
    start(async () => {
      try {
        const data = await customerRates({
          productId: item.productId,
          qty: item.qty,
          variation: item.variation,
          country: destination,
        });
        setRates(data);
        if (!saved && (!choice?.manual || choice.country !== destination))
          onChoose({ ...data[0], manual: false });
      } catch {
        setError(
          "Unable to load delivery options. Check the quantity and destination or try again.",
        );
      }
    });
  }
  function select(rate: ShippingRate, manual: boolean) {
    const shipping = { ...rate, manual };
    if (!saved) {
      onChoose(shipping);
      return;
    }
    setError("");
    start(async () => {
      try {
        const result = await changeShipping({ ...item, shipping });
        if (!result.success) {
          setError(result.message);
          return;
        }
        setOpen(false);
        router.refresh();
      } catch {
        setError("Could not save shipping. Please try again.");
      }
    });
  }
  return (
    <div className="my-2 max-w-sm whitespace-normal text-left text-sm">
      <button
        type="button"
        disabled={pending}
        aria-expanded={open}
        className="text-left font-medium underline underline-offset-4"
        onClick={() =>
          open ? setOpen(false) : load(choice?.country ?? country)
        }
      >
        {choice
          ? rateLabel(choice) + " (" + choice.country + ")"
          : "Shipping options"}
      </button>
      {open && (
        <fieldset
          disabled={pending}
          className="mt-2 max-h-80 space-y-2 overflow-y-auto"
        >
          {!saved && (
            <label>
              Deliver to
              <select
                value={country}
                className="block w-full rounded-md border bg-background p-2"
                onChange={(event) => {
                  const next = event.target.value;
                  setCountry(next);
                  onChoose(undefined);
                  load(next);
                }}
              >
                {shippingCountries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {pending && <p role="status">Updating shipping…</p>}
          {error && <p role="alert">{error}</p>}
          {rates?.map((rate, i) => {
            const checked = choice?.manual
              ? rateKey(choice) === rateKey(rate)
              : i === 0;
            return (
              <button
                key={rateKey(rate)}
                type="button"
                aria-pressed={checked}
                className="flex w-full cursor-pointer items-start gap-2 rounded-md border p-2 text-left hover:bg-muted aria-pressed:border-foreground aria-pressed:bg-muted"
                onClick={() => select(rate, true)}
              >
                <span aria-hidden="true">{checked ? "✓" : "○"}</span>
                <span>
                  {rateLabel(rate)}
                  {i === 0 && <strong> · Default</strong>}
                </span>
              </button>
            );
          })}
          {choice?.manual && rates?.length ? (
            <button
              type="button"
              className="underline"
              onClick={() => select(rates[0], false)}
            >
              Use automatic shipping
            </button>
          ) : null}
        </fieldset>
      )}
      {!saved && (
        <p className="mt-1 text-xs text-muted-foreground">
          Defaults to the lowest price in the fastest delivery window. Confirmed
          at checkout.
        </p>
      )}
    </div>
  );
}
