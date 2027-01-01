/** What a draft quote comes to as typed in its form. Pure: the official figures are the BE's, at the save. */

import { feePlaces, skuKey } from "@/lib/domain/fee-places";

import { formLineAmount } from "./carton-price";
import { plateFeeAmount } from "./plate-work-selectors";
import { cartonSurchargeAmount } from "./pricing-selectors";

import type { PreviewItem } from "./selectors";
import type { Quote, QuoteFormValues } from "./types";

export interface TypedMoney {
  /** One per line of goods still on the quote; null while the line has neither a price nor a suggestion. */
  lines: (PreviewItem | null)[];
  /** Plate fees, then the surcharges per carton. */
  fees: PreviewItem[];
}

/**
 * Goods = cartons × carton price (F3; a blank price counts at the suggestion it is saved at), the plate fees (a required one
 * left blank counts at the plate floor, as the BE saves it) and the surcharges, each at the VAT the BE filled at the last
 * save. An order line taken off a supplement counts for nothing, as in the save, so the total is always the sum of the rows
 * on the page.
 */
export function typedMoney(
  values: Pick<QuoteFormValues, "lines" | "plateFees" | "removedOrderLineIds">,
  quote: Quote | undefined,
  /** The BE's suggested carton price of line `index`: a blank price is saved at it (ADR-0021). */
  suggestedOf: (index: number) => number | null = () => null,
): TypedMoney {
  const lines = values.lines ?? [];
  const plateFees = values.plateFees ?? [];
  const takenOff = new Set(values.removedOrderLineIds ?? []);
  const hidden = (index: number) => takenOff.has(lines[index]?.amendsOrderLineId ?? "");
  const onQuote = lines.map((line, index) => ({ line, index })).filter((at) => !hidden(at.index));

  const saved = new Map(quote?.lines.map((line) => [line.sku, line]) ?? []);
  const lineRate = (sku: string | undefined) => saved.get(skuKey(sku))?.taxRate ?? null;
  // Pricing plan §3: the plate fee's own rate as typed; empty → the rate the BE filled at the last save, if any.
  const plateRate = (typed: string | undefined, sku: string) =>
    typed && Number.isFinite(Number(typed))
      ? Number(typed)
      : (quote?.fees.find((fee) => fee.kind === "PLATE_FEE" && fee.sku === sku)?.taxRate ?? null);

  const places = feePlaces(lines, plateFees, hidden);
  const onPage = new Set([...places.rest, ...[...places.ofLine.values()].flat()]);
  const checks = new Map(quote?.priceCheck?.plateFees.map((fee) => [skuKey(fee.sku), fee]) ?? []);

  return {
    lines: onQuote.map(({ line, index }) => {
      const amount = formLineAmount(line, suggestedOf(index));
      return amount === null ? null : { amount, taxRate: lineRate(line.sku) };
    }),
    fees: [
      ...plateFees.flatMap((fee, index) => {
        const amount = onPage.has(index) && plateFeeAmount(fee.amount, checks.get(skuKey(fee.sku)));
        return amount ? [{ amount, taxRate: plateRate(fee.taxRate, fee.sku) }] : [];
      }),
      // Pricing plan §4: a line's surcharge per carton is a fee at the goods line's VAT (BE `CartonSurcharge`).
      ...onQuote.flatMap(({ line }) => {
        const amount = cartonSurchargeAmount(line.cartonSurchargePerCarton, line.cartons);
        return amount !== null && skuKey(line.sku) ? [{ amount, taxRate: lineRate(line.sku) }] : [];
      }),
    ],
  };
}

/** The same amounts at the same rates, item by item: two totals that only happen to meet are not the same money. */
export const sameMoney = (a: TypedMoney, b: TypedMoney): boolean =>
  JSON.stringify([a.lines, a.fees]) === JSON.stringify([b.lines, b.fees]);
