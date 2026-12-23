export type ShippingRate = {
  method: string;
  origin: string;
  country: string;
  days: string;
  cents: number;
};

export function rateKey(rate: ShippingRate) {
  return JSON.stringify([rate.origin, rate.method]);
}

function windowDays(days: string) {
  const values = days.match(/\d+/g)?.map(Number) ?? [];
  const start = values[0] ?? Number.MAX_SAFE_INTEGER;
  return [values[1] ?? start, start];
}

// Prefer the earliest latest-arrival day, then the earliest start and lowest fare.
export function compareRates(a: ShippingRate, b: ShippingRate) {
  const [endA, startA] = windowDays(a.days);
  const [endB, startB] = windowDays(b.days);
  return (
    endA - endB ||
    startA - startB ||
    a.cents - b.cents ||
    rateKey(a).localeCompare(rateKey(b))
  );
}

export function displayShippingMethod(method: string) {
  // Keep supplier/carrier identifiers out of customer-facing shipping details.
  return /cj|eprolo|hertwill/i.test(method.trim()) ? "" : method;
}

export function rateLabel(rate: ShippingRate) {
  const days = rate.days.replace(/^(\d+(?:\s*-\s*\d+)?)$/, "$1 days");
  return [displayShippingMethod(rate.method), days, "$" + (rate.cents / 100).toFixed(2)]
    .filter(Boolean)
    .join(" · ");
}

export function variantKey(variation?: string) {
  return variation
    ?.split(" · ")
    .map((part) => part.replace(/^[^:]+: /, ""))
    .join("-");
}
