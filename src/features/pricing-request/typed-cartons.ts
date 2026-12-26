/**
 * Cartons the salesperson already typed before the create form opened (the chat's quick quote), carried in the address
 * beside the SKUs. The BE's prefill knows nothing of them, so the form takes them over its own starting figures.
 */

import { evenSplit } from "./selectors";

import type { PricingRequestFormValues } from "./input-schemas";

/**
 * Cartons per SKU, read from the repeated `skus` / `cartons` of the address: the n-th number belongs to the n-th SKU.
 * Lists that do not pair up say nothing about any line, so nothing is taken. The same SKU twice is one line of the form
 * (the BE prefills each SKU once), so its numbers add up.
 */
export function typedCartons(
  skus: readonly string[],
  cartons: readonly string[],
): ReadonlyMap<string, number> {
  const typed = new Map<string, number>();
  if (skus.length !== cartons.length) return typed;
  skus.forEach((sku, index) => {
    const value = Number(cartons[index]);
    if (Number.isSafeInteger(value) && value > 0) typed.set(sku, (typed.get(sku) ?? 0) + value);
  });
  return typed;
}

/** The form starting from the typed cartons; a line nobody typed a number for keeps the prefill's. */
export function withTypedCartons(
  form: PricingRequestFormValues,
  typed: ReadonlyMap<string, number>,
): PricingRequestFormValues {
  if (typed.size === 0) return form;
  return {
    ...form,
    lines: form.lines.map((line) => {
      const cartons = typed.get(line.sku);
      if (cartons === undefined || cartons === line.cartons) return line;
      return { ...line, cartons, batchCartons: evenSplit(cartons, form.batchCount) };
    }),
  };
}
